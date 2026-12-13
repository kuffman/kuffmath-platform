from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_ode_logistic_equilibrium_and_vortex():
    res = client.post(
        "/api/v1/ode/analyze",
        json={"ode_id": "logistic", "x0": 0.0, "y0": 3.0, "field_id": "vortex"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["slope_at_ic"] == 0.0
    assert data["divergence_at_pt"] == 0.0
    assert data["curl_at_pt"] == 2.0
    assert "Incompressible" in data["field_classification"]


def test_ode_exponential_particular_solution():
    res = client.post(
        "/api/v1/ode/analyze",
        json={"ode_id": "exponential", "x0": 0.0, "y0": 2.0, "field_id": "source"},
    )
    assert res.status_code == 200
    data = res.json()
    assert "2" in data["particular_solution_latex"]
    assert data["curl_at_pt"] == 0.0
    assert data["divergence_at_pt"] == 2.0


def test_generate_uni_ode_problem():
    res = client.post("/api/v1/generate", json={"module_id": "uni_ode_systems"})
    assert res.status_code == 200
    assert res.json()["module_id"] == "uni_ode_systems"
