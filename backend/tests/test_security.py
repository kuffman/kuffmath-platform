import hashlib
import secrets
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from app.core import isolation
from app.core.config import Principal, Settings
from app.main import create_app

URL = "/api/v1/verify"
DATA = {"student_latex": "x", "target_latex": "x"}
LEARNER, OPERATOR = [secrets.token_urlsafe(32) for _ in range(2)]
AUTH = {"Authorization": "Bearer " + LEARNER}
ADMIN = {"Authorization": "Bearer " + OPERATOR}


def service(**options):
    identities = [
        Principal(role=role, digest=hashlib.sha256(token.encode()).hexdigest())
        for role, token in (("learner", LEARNER), ("operator", OPERATOR))
    ]
    return create_app(Settings(principals=identities, **options))


def test_access():
    with TestClient(create_app(Settings(principals=()))) as client:
        assert client.post(URL, headers=AUTH, json=DATA).status_code == 401
    with TestClient(service()) as client:
        assert client.get("/health").json() == {"status": "ok"}
        for suffix in ("verify", "generate", "generate/exam", "linalg/analyze",
                       "ode/analyze", "fourier/analyze", "complex/analyze", "multivar/analyze"):
            assert client.post("/api/v1/" + suffix, json={}).status_code == 401
        assert client.post(URL, headers=ADMIN, json=DATA).status_code == 403
        assert client.get("/diagnostics", headers=AUTH).status_code == 403
        assert client.get("/diagnostics", headers=ADMIN).json()["workers"]["active"] == 0
        assert client.get("/api/v1/session", headers=AUTH).status_code == 200
        assert client.get("/docs").status_code == 401


def test_origins_and_budget():
    with pytest.raises(ValueError):
        Settings(allowed_origins=["*"])
    with TestClient(service(requests_per_minute=1)) as client:
        for origin, allowed in [("http://localhost:5173", True), ("https://untrusted.invalid", False)]:
            r = client.options(URL, headers={"Origin": origin, "Access-Control-Request-Method": "POST"})
            assert (r.headers.get("access-control-allow-origin") == origin) == allowed
            assert "access-control-allow-credentials" not in r.headers
        assert client.post(URL, headers={**AUTH, "Origin": origin}, json=DATA).status_code == 403
        assert client.get("/api/v1/session", headers=AUTH).status_code == 200
        assert client.get("/api/v1/session", headers=AUTH).status_code == 429


def test_limits_and_redaction():
    with TestClient(service()) as client:
        for path, data, code in [
            (URL, {"student_latex": "private-example"}, 422),
            (URL, {**DATA, "student_latex": "x" * 501}, 413),
            (URL, {**DATA, "student_latex": "x" * 9000}, 413),
            (URL, {**DATA, "unexpected": 1}, 422),
            ("/api/v1/generate/exam", {"modules": ["all"] * 17}, 422),
            ("/api/v1/linalg/analyze", {"rows": [[1], [1]]}, 422),
        ]:
            r = client.post(path, headers=AUTH, json=data)
            assert r.status_code == code
            assert r.headers["x-request-id"] == r.json()["request_id"]
            assert "private-example" not in r.text and LEARNER not in r.text
        assert client.get("/diagnostics", headers=ADMIN).json()["workers"].get("started", 0) == 0


def stub(monkeypatch, code):
    monkeypatch.setattr(isolation, "command", lambda *_: [sys.executable, "-I", "-c", code])


def test_termination_and_recovery(monkeypatch):
    app = service(timeout_seconds=0.35, concurrency=1)
    with TestClient(app) as client:
        with monkeypatch.context() as patch, ThreadPoolExecutor(1) as pool:
            stub(patch, "import time;print('READY',flush=True);time.sleep(5)")
            start = time.monotonic()
            future = pool.submit(client.post, URL, headers=AUTH, json=DATA)
            while not app.state.workers.diagnostics()["active"] and time.monotonic()-start < 1:
                time.sleep(0.005)
            assert client.get("/health").status_code == 200
            assert client.post(URL, headers=AUTH, json=DATA).json()["code"] == "CAPACITY"
            r = future.result(timeout=3)
            assert r.status_code == 408 and r.json()["code"] == "TIMEOUT"
            assert time.monotonic()-start < 2
        assert client.post(URL, headers=AUTH, json=DATA).json()["is_equivalent"]
        stats = app.state.workers.diagnostics()
        assert stats["started"] == stats["reaped"] == 2 and stats["active"] == 0


@pytest.mark.parametrize("code,expected", [
    ("import sys;sys.exit(7)", "WORKER_ERROR"),
    ("import time;time.sleep(5)", "STARTUP_TIMEOUT"),
    ("print('READY',flush=True);print('x'*300000)", "OUTPUT_LIMIT"),
    ("import time;x=bytearray(48*1024**2);time.sleep(2)", "MEMORY_LIMIT"),
])
def test_worker_failures(monkeypatch, code, expected):
    stub(monkeypatch, code)
    app = service(memory_mib=32, startup_seconds=0.6)
    with TestClient(app) as client:
        response = client.post(URL, headers=AUTH, json=DATA)
        assert response.json()["code"] == expected
        assert app.state.workers.diagnostics()["reaped"] == 1
