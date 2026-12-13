from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_analyze_paraboloid_minimum():
    res = client.post(
        "/api/v1/multivar/analyze",
        json={"surface_id": "paraboloid", "x0": 0.0, "y0": 0.0},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["z0_float"] == -1.0
    assert data["grad_norm_float"] == 0.0
    assert data["hessian_det_float"] > 0
    assert "Bowl Up" in data["curvature_label"]


def test_analyze_saddle_critical_point():
    res = client.post(
        "/api/v1/multivar/analyze",
        json={"surface_id": "saddle", "x0": 0.0, "y0": 0.0},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["grad_norm_float"] == 0.0
    assert data["hessian_det_float"] < 0
    assert "Saddle" in data["curvature_label"]


def test_generate_uni_multivar_problem():
    res = client.post("/api/v1/generate", json={"module_id": "uni_multivar_calc"})
    assert res.status_code == 200
    assert res.json()["module_id"] == "uni_multivar_calc"
