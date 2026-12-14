from __future__ import annotations

import hashlib
from fastapi.testclient import TestClient

from app.core.config import Principal, Settings
from app.main import create_app

TEST_TOKEN = "test-learner-token-0123456789abcdef0123456789"
TEST_DIGEST = hashlib.sha256(TEST_TOKEN.encode("utf-8")).hexdigest()


def _client() -> TestClient:
    settings = Settings(principals=(Principal(digest=TEST_DIGEST, role="learner"),))
    return TestClient(create_app(settings))


def _headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {TEST_TOKEN}"}


def test_solve_quadratic_equation():
    with _client() as client:
        res = client.post(
            "/api/v1/solve",
            headers=_headers(),
            json={"expression_latex": "x^2 - 5x + 6 = 0", "operation": "solve", "variable": "x"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "solved"
        assert "x = 2" in body["exact_solutions_latex"]
        assert "x = 3" in body["exact_solutions_latex"]
        assert len(body["steps"]) >= 2


def test_solve_differentiate_and_integrate():
    with _client() as client:
        diff_res = client.post(
            "/api/v1/solve",
            headers=_headers(),
            json={"expression_latex": "x^3 \\sin(2x)", "operation": "differentiate", "variable": "x"},
        )
        assert diff_res.status_code == 200
        assert "cos" in diff_res.json()["result_latex"]

        int_res = client.post(
            "/api/v1/solve",
            headers=_headers(),
            json={
                "expression_latex": "3x^2 + 2x",
                "operation": "integrate",
                "variable": "x",
                "lower_bound_latex": "0",
                "upper_bound_latex": "2",
            },
        )
        assert int_res.status_code == 200
        assert int_res.json()["result_latex"] == "12"
