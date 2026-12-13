from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_analyze_3x3_diagonal_eigenvalues():
    res = client.post(
        "/api/v1/linalg/analyze",
        json={"rows": [[2, 0, 0], [0, 3, 0], [0, 0, -1]]},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["determinant_float"] == -6.0
    assert data["rank"] == 3
    assert data["is_invertible"] is True
    eig_vals = sorted([e["value_float"] for e in data["eigenvalues"] if e["value_float"] is not None])
    assert eig_vals == [-1.0, 2.0, 3.0]


def test_analyze_singular_matrix():
    res = client.post(
        "/api/v1/linalg/analyze",
        json={"rows": [[1, 2, 3], [2, 4, 6], [0, 1, 1]]},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["determinant_float"] == 0.0
    assert data["rank"] == 2
    assert data["is_invertible"] is False
    assert data["inverse_latex"] is None


def test_generate_uni_linalg_problem():
    res = client.post("/api/v1/generate", json={"module_id": "uni_linalg_matrices"})
    assert res.status_code == 200
    assert res.json()["module_id"] == "uni_linalg_matrices"
