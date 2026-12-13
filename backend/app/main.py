from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException

from app.api.v1.router import api_router
from app.core.boundary import MESSAGES, Boundary, Guard, failure
from app.core.config import Settings
from app.core.isolation import Workers


def create_app(policy: Settings | None = None):
    policy = policy or Settings()
    workers = Workers(policy)
    boundary = Boundary(policy)

    @asynccontextmanager
    async def lifespan(_app):
        try:
            yield
        finally:
            await workers.close()

    service = FastAPI(title="KuffMath SymPy CAS Engine", version="1.0.0",
                      openapi_url=None, redirect_slashes=False, lifespan=lifespan)
    service.state.workers = workers
    service.state.boundary = boundary
    service.add_middleware(Guard, boundary=boundary)
    service.add_middleware(CORSMiddleware, allow_origins=list(policy.allowed_origins),
                           allow_methods=["GET", "POST"], allow_credentials=False,
                           allow_headers=["Authorization", "Content-Type"],
                           expose_headers=["X-Request-ID"])
    service.include_router(api_router, prefix="/api/v1")

    @service.exception_handler(RequestValidationError)
    async def invalid(request, _exc):
        return failure(request, 422, "INVALID_INPUT")

    @service.exception_handler(HTTPException)
    async def problem(request, exc):
        code = exc.detail if isinstance(exc.detail, str) and exc.detail in MESSAGES else "NOT_FOUND"
        return failure(request, exc.status_code, code)

    @service.exception_handler(Exception)
    async def unavailable(request, _exc):
        return failure(request, 500, "INTERNAL_ERROR")

    @service.get("/health")
    async def health_check():
        return {"status": "ok"}

    @service.get("/api/v1/session")
    async def session():
        return {"role": "learner"}

    @service.get("/diagnostics")
    async def diagnostics(request: Request):
        return {"workers": workers.diagnostics(), "errors": dict(boundary.errors)}

    return service


app = create_app()
