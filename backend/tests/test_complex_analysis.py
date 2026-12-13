from __future__ import annotations
import math
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_conformal_quadratic_and_simple_pole_residue():
    resp = client.post(
        "/api/v1/complex/analyze",
        json={
            "map_id": "quadratic",
            "x0": 1.0,
            "y0": 0.5,
            "grid_radius": 0.6,
            "contour_id": "simple_poles_unit",
            "contour_x": 0.0,
            "contour_y": 0.8,
            "contour_r": 1.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["conformal"]["is_holomorphic"] is True
    assert data["conformal"]["w0"] == [0.75, 1.0]
    assert len(data["conformal"]["curves"]) == 10
    # Contour centered at (0, 0.8) with r=1 encloses z=i (Res = -i/2), so integral = 2*pi*i*(-i/2) = pi
    assert data["contour"]["enclosed_count"] == 1
    assert math.isclose(data["contour"]["integral_re"], math.pi, rel_tol=1e-4)
    assert math.isclose(data["contour"]["integral_im"], 0.0, abs_tol=1e-4)


def test_non_holomorphic_and_trig_pole():
    resp = client.post(
        "/api/v1/complex/analyze",
        json={
            "map_id": "non_holomorphic",
            "x0": 0.5,
            "y0": 0.5,
            "grid_radius": 0.5,
            "contour_id": "trig_singularity",
            "contour_x": 0.0,
            "contour_y": 0.0,
            "contour_r": 1.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["conformal"]["is_holomorphic"] is False
    # sin(z)/z^4 has residue -1/6 at z=0 -> integral = -pi*i/3
    assert data["contour"]["enclosed_count"] == 1
    assert math.isclose(data["contour"]["integral_im"], -math.pi / 3.0, rel_tol=1e-4)
