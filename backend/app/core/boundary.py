"""Protect requests before JSON decoding or job admission."""
import asyncio
import hashlib
import hmac
import json
import math
import re
import time
from collections import Counter, deque
from uuid import uuid4

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse

from app.core.jobs import MAX_REQUEST

MESSAGES = {
    "AUTH_REQUIRED": "A valid access token is required.",
    "FORBIDDEN": "Access is not permitted.",
    "RATE_LIMIT": "Request budget reached. Please wait before retrying.",
    "INPUT_LIMIT": "The request exceeds the allowed size or complexity.",
    "INVALID_INPUT": "Check the request format and allowed values.",
    "TIMEOUT": "Calculation timed out. Try a simpler expression.",
    "STARTUP_TIMEOUT": "Calculation service did not start in time.",
    "CAPACITY": "All calculation slots are occupied. Retry shortly.",
    "MEMORY_LIMIT": "Calculation exceeded the memory budget.",
    "CPU_LIMIT": "Calculation exceeded the CPU budget.",
    "OUTPUT_LIMIT": "Result exceeds the allowed size.",
    "CANCELLED": "Calculation cancelled.",
    "WORKER_ERROR": "Calculation could not be completed.",
    "MONITOR_ERROR": "Resource monitoring is unavailable.",
    "NOT_FOUND": "Route unavailable.",
    "INTERNAL_ERROR": "Service unavailable.",
}


def failure(request, status, code):
    request.app.state.boundary.errors[code] += 1
    headers = {"WWW-Authenticate": "Bearer"} if status == 401 else {}
    if status == 429:
        headers["Retry-After"] = "60"
    return JSONResponse(
        {"code": code, "detail": MESSAGES[code], "request_id": request.state.request_id},
        status_code=status, headers=headers,
    )


def unique_keys(entries):
    result = dict(entries)
    if len(result) != len(entries):
        raise ValueError
    return result


def validate_tree(value, depth=0):
    if depth > 6:
        raise ValueError
    if isinstance(value, (list, dict)):
        if len(value) > 32:
            raise ValueError
        for item in value.values() if isinstance(value, dict) else value:
            validate_tree(item, depth + 1)
    elif isinstance(value, (float, int)):
        if not math.isfinite(value) or abs(value) > 1e9:
            raise ValueError
    elif isinstance(value, str):
        value.encode("utf-8")
        if (len(value) > 500 or len(re.findall(r"[+*/^\\-]", value)) > 96
                or value.count("^") > 16 or re.search(r"\d{33}", value)):
            raise HTTPException(413, "INPUT_LIMIT")
        level = 0
        for c in value:
            level += int(c in "({[") - int(c in ")}]")
            if level > 24:
                raise HTTPException(413, "INPUT_LIMIT")


class Boundary:
    def __init__(self, policy):
        self.policy = policy
        self.budgets = [deque() for _ in policy.principals]
        self.errors = Counter()

    def authorize(self, request):
        origins = request.headers.getlist("origin")
        if not origins:
            forwarded_host = request.headers.get("x-forwarded-host", "").split(",")[0].strip()
            allowed_hosts = {o.split("://", 1)[-1].split("/", 1)[0] for o in self.policy.allowed_origins}
            if request.method == "GET" or (forwarded_host and forwarded_host in allowed_hosts):
                origins = [next(iter(self.policy.allowed_origins), "")]
        if origins and (len(origins) != 1 or origins[0] not in self.policy.allowed_origins):
            raise HTTPException(403, "FORBIDDEN")
        if request.url.path == "/health" and request.method == "GET":
            return
        headers = request.headers.getlist("authorization")
        match = re.fullmatch(r"Bearer ([A-Za-z0-9._~-]{32,256})", headers[0]) if len(headers) == 1 else None
        if not match:
            raise HTTPException(401, "AUTH_REQUIRED")
        digest = hashlib.sha256(match[1].encode()).hexdigest()
        index = None
        for i, principal in enumerate(self.policy.principals):
            if hmac.compare_digest(digest, principal.digest):
                index = i
        if index is None:
            raise HTTPException(401, "AUTH_REQUIRED")
        required = "operator" if request.url.path == "/diagnostics" else "learner"
        if self.policy.principals[index].role != required:
            raise HTTPException(403, "FORBIDDEN")
        now = time.monotonic()
        recent = self.budgets[index]
        while recent and recent[0] <= now - 60:
            recent.popleft()
        if len(recent) >= self.policy.requests_per_minute:
            raise HTTPException(429, "RATE_LIMIT")
        recent.append(now)


class Guard:
    def __init__(self, app, boundary):
        self.app = app
        self.boundary = boundary

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request = Request(scope, receive)
        request.state.request_id = uuid4().hex

        async def secure_send(message):
            if message["type"] == "http.response.start":
                message["headers"].extend([
                    (b"cache-control", b"no-store"),
                    (b"x-content-type-options", b"nosniff"),
                    (b"x-request-id", request.state.request_id.encode()),
                ])
            await send(message)

        try:
            self.boundary.authorize(request)
            if request.method == "POST":
                types = request.headers.getlist("content-type")
                if (len(types) != 1 or types[0].partition(";")[0].lower() != "application/json"
                        or "content-encoding" in request.headers):
                    raise HTTPException(415, "INVALID_INPUT")
                lengths = request.headers.getlist("content-length")
                if lengths:
                    if len(lengths) != 1 or not re.fullmatch("[0-9]{1,10}", lengths[0]):
                        raise ValueError
                    if int(lengths[0]) > MAX_REQUEST:
                        raise HTTPException(413, "INPUT_LIMIT")
                body = bytearray()
                async with asyncio.timeout(5):
                    async for chunk in request.stream():
                        if len(body) + len(chunk) > MAX_REQUEST:
                            raise HTTPException(413, "INPUT_LIMIT")
                        body.extend(chunk)
                parsed = json.loads(body.decode(), object_pairs_hook=unique_keys)
                if not isinstance(parsed, dict):
                    raise ValueError
                validate_tree(parsed)
                pending = True

                async def replay():
                    nonlocal pending
                    if pending:
                        pending = False
                        return {"type": "http.request", "body": bytes(body), "more_body": False}
                    return await receive()

                return await self.app(scope, replay, secure_send)
        except HTTPException as exc:
            response = failure(request, exc.status_code, exc.detail)
        except (ValueError, OverflowError, RecursionError, TimeoutError):
            response = failure(request, 422, "INVALID_INPUT")
        else:
            return await self.app(scope, receive, secure_send)
        await response(scope, receive, secure_send)
