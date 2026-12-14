from __future__ import annotations

import hashlib
import math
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


def test_inclined_plane_equilibrium_and_acceleration():
    with _client() as client:
        res = client.post(
            "/api/v1/mechanics/analyze",
            headers=_headers(),
            json={
                "scenario_id": "inclined_plane",
                "mass_kg": 5.0,
                "incline_deg": 30.0,
                "mu": 0.25,
                "pull_force_n": 35.0,
                "pull_angle_deg": 15.0,
                "eval_time_s": 2.0,
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["scenario_id"] == "inclined_plane"
        ip = body["inclined_plane"]
        assert math.isclose(ip["normal_reaction_n"], 33.3765, rel_tol=1e-3)
        assert math.isclose(ip["limiting_friction_n"], 8.3441, rel_tol=1e-3)
        assert ip["motion_state"] == "accelerating_up"
        assert ip["acceleration_ms2"] > 0.15

        # Equilibrium check when |P cos alpha - mg sin theta| <= F_max
        eq_res = client.post(
            "/api/v1/mechanics/analyze",
            headers=_headers(),
            json={
                "scenario_id": "inclined_plane",
                "mass_kg": 5.0,
                "incline_deg": 30.0,
                "mu": 0.25,
                "pull_force_n": 25.0,
                "pull_angle_deg": 0.0,
                "eval_time_s": 1.0,
            },
        )
        assert eq_res.status_code == 200
        eq_ip = eq_res.json()["inclined_plane"]
        assert eq_ip["motion_state"] == "equilibrium"
        assert eq_ip["acceleration_ms2"] == 0.0


def test_pulley_system_table_and_atwood():
    with _client() as client:
        res = client.post(
            "/api/v1/mechanics/analyze",
            headers=_headers(),
            json={
                "scenario_id": "pulley_system",
                "pulley_mode": "table_hanging",
                "mass1_kg": 4.0,
                "mass2_kg": 6.0,
                "incline_deg": 0.0,
                "mu": 0.2,
                "eval_time_s": 1.0,
            },
        )
        assert res.status_code == 200
        ps = res.json()["pulley_system"]
        assert math.isclose(ps["acceleration_ms2"], 5.096, rel_tol=1e-3)
        assert math.isclose(ps["tension_n"], 28.224, rel_tol=1e-3)
        assert ps["motion_state"] == "descending_m2"

        # Vertical Atwood machine check
        atwood_res = client.post(
            "/api/v1/mechanics/analyze",
            headers=_headers(),
            json={
                "scenario_id": "pulley_system",
                "pulley_mode": "atwood_vertical",
                "mass1_kg": 3.0,
                "mass2_kg": 5.0,
                "eval_time_s": 1.0,
            },
        )
        assert atwood_res.status_code == 200
        atwood = atwood_res.json()["pulley_system"]
        assert math.isclose(atwood["acceleration_ms2"], 2.45, rel_tol=1e-3)
        assert math.isclose(atwood["tension_n"], 36.75, rel_tol=1e-3)
        assert math.isclose(atwood["pulley_force_n"], 73.5, rel_tol=1e-3)


def test_projectile_2d_range_and_height():
    with _client() as client:
        res = client.post(
            "/api/v1/mechanics/analyze",
            headers=_headers(),
            json={
                "scenario_id": "projectile_2d",
                "launch_speed": 20.0,
                "launch_angle_deg": 30.0,
                "initial_height": 0.0,
                "eval_time_s": 1.0,
            },
        )
        assert res.status_code == 200
        pj = res.json()["projectile_2d"]
        assert math.isclose(pj["time_of_flight_s"], 20.0 / 9.8, rel_tol=1e-3)
        assert math.isclose(pj["max_height_m"], 100.0 / 19.6, rel_tol=1e-3)
        assert len(pj["trajectory_points"]) == 65
