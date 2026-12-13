"""Exercise the accepted math suites through real authorization and process isolation."""
import hashlib
import secrets

import pytest
from fastapi.testclient import TestClient

from app.core.config import Principal, Settings
from app.main import create_app

ACCEPTED = {"test_adversarial_matrix", "test_equivalence", "test_complex_analysis", "test_integrity", "test_generator",
            "test_fourier", "test_linalg", "test_multivar", "test_ode"}


@pytest.fixture(scope="module", autouse=True)
def authenticated_math_client(request):
    if request.module.__name__.split(".")[-1] not in ACCEPTED:
        yield
        return
    token = secrets.token_urlsafe(32)
    identity = Principal(role="learner", digest=hashlib.sha256(token.encode()).hexdigest())
    service = create_app(Settings(principals=(identity,)))
    previous = request.module.client
    with TestClient(service, headers={"Authorization": "Bearer " + token}) as client:
        request.module.client = client
        try:
            yield
        finally:
            request.module.client = previous
    assert service.state.workers.diagnostics()["active"] == 0
