from __future__ import annotations
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_fourier_square_wave_and_heat_pde():
    resp = client.post(
        "/api/v1/fourier/analyze",
        json={
            "waveform_id": "square",
            "n_terms": 9,
            "pde_id": "heat_plucked",
            "diffusivity_or_speed": 1.0,
            "t_val": 0.2,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fourier"]["waveform_id"] == "square"
    assert len(data["fourier"]["harmonics"]) == 9
    assert data["fourier"]["harmonics"][0]["bn"] > 1.27
    assert data["fourier"]["parseval_ratio_pct"] > 90.0
    assert data["pde"]["pde_id"] == "heat_plucked"
    assert len(data["pde"]["x_grid"]) == 161
    assert data["pde"]["u_current"][0] == 0.0
    assert data["pde"]["u_current"][-1] == 0.0


def test_fourier_triangle_and_wave_pde():
    resp = client.post(
        "/api/v1/fourier/analyze",
        json={
            "waveform_id": "triangle",
            "n_terms": 11,
            "pde_id": "wave_plucked",
            "diffusivity_or_speed": 1.5,
            "t_val": 0.4,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fourier"]["parseval_ratio_pct"] > 99.5
    assert data["fourier"]["max_overshoot"] < 0.05
    assert data["pde"]["pde_id"] == "wave_plucked"
