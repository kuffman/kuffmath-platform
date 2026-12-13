from __future__ import annotations

import math
import time
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.cas.parser import safe_parse_latex
from app.core import isolation
from app.main import app

client = TestClient(app)


def _resolve_route(expected: str) -> str:
    target = expected.rstrip("/")
    for route in app.routes:
        path = getattr(route, "path", "")
        if path.rstrip("/") == target:
            return path
    return expected


VERIFY_URL = _resolve_route("/api/v1/verify")
GENERATE_URL = _resolve_route("/api/v1/generate")
LINALG_URL = _resolve_route("/api/v1/linalg/analyze")
ODE_URL = _resolve_route("/api/v1/ode/analyze")
FOURIER_URL = _resolve_route("/api/v1/fourier/analyze")
COMPLEX_URL = _resolve_route("/api/v1/complex/analyze")


def _assert_no_nan_or_inf(payload: Any, path: str = "root") -> None:
    if isinstance(payload, float):
        assert math.isfinite(payload), f"Non-finite float {payload} at {path}"
    elif isinstance(payload, dict):
        for k, v in payload.items():
            _assert_no_nan_or_inf(v, f"{path}.{k}")
    elif isinstance(payload, list):
        for i, v in enumerate(payload):
            _assert_no_nan_or_inf(v, f"{path}[{i}]")


# ---------------------------------------------------------------------------
# CAS-01: Nonidentical functions agreeing at all numerical sample points
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "student_latex,target_latex,expected_eq",
    [
        (r"0", r"\sin(\pi x)", False),
        (r"x", r"\sqrt{x^2}", False),
        (r"\cos(2x)", r"1 - 2\sin^2(x)", True),
    ],
)
def test_cas_01_nonidentical_agreeing_at_sample_points(
    student_latex: str, target_latex: str, expected_eq: bool
) -> None:
    res = client.post(
        VERIFY_URL,
        json={"student_latex": student_latex, "target_latex": target_latex, "domain": "real"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_equivalent"] is expected_eq
    if expected_eq:
        assert body["feedback_type"] == "correct"


# ---------------------------------------------------------------------------
# CAS-02: Domain restrictions lost during symbolic simplification
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "student_latex,target_latex",
    [
        (r"x + 1", r"\frac{x^2 - 1}{x - 1}"),
        (r"2\ln(x)", r"\ln(x^2)"),
    ],
)
def test_cas_02_domain_restrictions_preserved(student_latex: str, target_latex: str) -> None:
    res = client.post(
        VERIFY_URL,
        json={"student_latex": student_latex, "target_latex": target_latex, "domain": "real"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_equivalent"] is False


# ---------------------------------------------------------------------------
# CAS-03: Malformed LaTeX, constants and unsupported notation
# ---------------------------------------------------------------------------
@pytest.mark.parametrize("bad_latex", [r"\frac{1}{2", r"\left(x + 1", "", r"\sqrt{"])
def test_cas_03_malformed_latex_rejected_gracefully(bad_latex: str) -> None:
    res = client.post(
        VERIFY_URL,
        json={"student_latex": bad_latex, "target_latex": "x + 1"},
    )
    assert res.status_code in (200, 422)
    if res.status_code == 200:
        body = res.json()
        assert body["is_equivalent"] is False
        assert body["feedback_type"] == "syntax_error"


def test_cas_03_standard_constants_resolved() -> None:
    res = client.post(
        VERIFY_URL,
        json={"student_latex": r"e^{i\pi} + 1", "target_latex": "0", "domain": "complex"},
    )
    assert res.status_code == 200
    assert res.json()["is_equivalent"] is True


# ---------------------------------------------------------------------------
# LA-01: Singular and nearly singular matrices
# ---------------------------------------------------------------------------
def test_la_01_singular_and_nearly_singular_matrices() -> None:
    singular = client.post(
        LINALG_URL,
        json={"rows": [[1.0, 2.0, 3.0], [2.0, 4.0, 6.0], [1.0, 1.0, 1.0]]},
    )
    assert singular.status_code == 200
    s_body = singular.json()
    _assert_no_nan_or_inf(s_body)
    assert s_body["is_invertible"] is False
    assert s_body["inverse_latex"] is None
    assert s_body["rank"] == 2
    assert abs(s_body["determinant_float"]) < 1e-12

    near_singular = client.post(
        LINALG_URL,
        json={"rows": [[1.0, 1.0], [1.0, 1.0 + 1e-13]]},
    )
    assert near_singular.status_code == 200
    ns_body = near_singular.json()
    _assert_no_nan_or_inf(ns_body)
    assert abs(ns_body["determinant_float"]) < 1e-12


# ---------------------------------------------------------------------------
# LA-02: Repeated eigenvalues and defective matrices
# ---------------------------------------------------------------------------
def test_la_02_repeated_eigenvalues_and_defective_matrices() -> None:
    jordan = client.post(
        LINALG_URL,
        json={"rows": [[2.0, 1.0, 0.0], [0.0, 2.0, 1.0], [0.0, 0.0, 2.0]]},
    )
    assert jordan.status_code == 200
    j_body = jordan.json()
    _assert_no_nan_or_inf(j_body)
    total_alg = sum(item["multiplicity"] for item in j_body["eigenvalues"])
    total_geom = sum(item["geometric_multiplicity"] for item in j_body["eigenvalues"])
    assert total_alg == 3
    assert total_geom == 1

    scalar = client.post(
        LINALG_URL,
        json={"rows": [[3.0, 0.0, 0.0], [0.0, 3.0, 0.0], [0.0, 0.0, 3.0]]},
    )
    assert scalar.status_code == 200
    sc_body = scalar.json()
    total_geom_scalar = sum(item["geometric_multiplicity"] for item in sc_body["eigenvalues"])
    assert total_geom_scalar == 3


# ---------------------------------------------------------------------------
# ODE-01: Analytical solutions and numerical convergence
# ---------------------------------------------------------------------------
def test_ode_01_analytical_and_numerical_convergence() -> None:
    res = client.post(
        ODE_URL,
        json={"ode_id": "logistic", "x0": 0.0, "y0": 0.5, "field_id": "vortex"},
    )
    assert res.status_code == 200
    body = res.json()
    _assert_no_nan_or_inf(body)
    expected_slope = 0.5 * (1.0 - 0.5 / 3.0)
    assert body["slope_at_ic"] == pytest.approx(expected_slope, rel=1e-6)
    assert body["general_solution_latex"]
    assert body["particular_solution_latex"]

    # If trajectory points are present, verify agreement with exact logistic curve y(x) = 3 / (1 + 5*e^-x)
    traj = body.get("trajectory") or body.get("rk4_points") or []
    for pt in traj:
        x_val = pt["x"] if isinstance(pt, dict) else pt[0]
        y_val = pt["y"] if isinstance(pt, dict) else pt[1]
        y_exact = 3.0 / (1.0 + 5.0 * math.exp(-x_val))
        assert y_val == pytest.approx(y_exact, abs=1e-3)


# ---------------------------------------------------------------------------
# ODE-02: Singular initial conditions and equilibrium solutions
# ---------------------------------------------------------------------------
@pytest.mark.parametrize("y_eq", [0.0, 3.0])
def test_ode_02_equilibrium_and_singular_initial_conditions(y_eq: float) -> None:
    res = client.post(
        ODE_URL,
        json={"ode_id": "logistic", "x0": 0.0, "y0": y_eq, "field_id": "saddle_field"},
    )
    assert res.status_code == 200
    body = res.json()
    _assert_no_nan_or_inf(body)
    assert body["slope_at_ic"] == pytest.approx(0.0, abs=1e-9)

    # Boundary / origin test across remaining presets
    for preset in ("exponential", "circle", "isocline"):
        edge = client.post(
            ODE_URL,
            json={"ode_id": preset, "x0": 0.0, "y0": 0.0, "field_id": "source"},
        )
        assert edge.status_code == 200
        _assert_no_nan_or_inf(edge.json())


# ---------------------------------------------------------------------------
# PDE-01: Boundary conditions, initial conditions and energy behaviour
# ---------------------------------------------------------------------------
def test_pde_01_boundary_conditions_and_energy_behavior() -> None:
    t0 = client.post(
        FOURIER_URL,
        json={
            "waveform_id": "triangle",
            "n_terms": 15,
            "pde_id": "heat_plucked",
            "diffusivity_or_speed": 1.0,
            "t_val": 0.0,
        },
    ).json()
    t1 = client.post(
        FOURIER_URL,
        json={
            "waveform_id": "triangle",
            "n_terms": 15,
            "pde_id": "heat_plucked",
            "diffusivity_or_speed": 1.0,
            "t_val": 0.5,
        },
    ).json()

    _assert_no_nan_or_inf(t0)
    _assert_no_nan_or_inf(t1)
    # Dirichlet boundary conditions at x = 0 and x = L
    assert t1["pde"]["u_current"][0] == pytest.approx(0.0, abs=1e-6)
    assert t1["pde"]["u_current"][-1] == pytest.approx(0.0, abs=1e-6)
    # Monotonic energy dissipation for heat equation
    assert t1["pde"]["modal_energy"] < t0["pde"]["modal_energy"]

    # Wave equation energy conservation
    w0 = client.post(
        FOURIER_URL,
        json={
            "waveform_id": "triangle",
            "n_terms": 15,
            "pde_id": "wave_plucked",
            "diffusivity_or_speed": 1.5,
            "t_val": 0.0,
        },
    ).json()
    w_mid = client.post(
        FOURIER_URL,
        json={
            "waveform_id": "triangle",
            "n_terms": 15,
            "pde_id": "wave_plucked",
            "diffusivity_or_speed": 1.5,
            "t_val": 0.7,
        },
    ).json()
    assert 0.0 <= w_mid["pde"]["modal_energy"] <= w0["pde"]["modal_energy"] + 1e-6

    w_period = client.post(
        FOURIER_URL,
        json={
            "waveform_id": "triangle",
            "n_terms": 15,
            "pde_id": "wave_plucked",
            "diffusivity_or_speed": 1.5,
            "t_val": 2.0 * math.pi / 1.5,
        },
    ).json()
    assert w_period["pde"]["modal_energy"] == pytest.approx(w0["pde"]["modal_energy"], rel=1e-4)


# ---------------------------------------------------------------------------
# CA-01: Undefined complex maps and zero derivatives
# ---------------------------------------------------------------------------
def test_ca_01_undefined_maps_and_zero_derivatives() -> None:
    # Critical point f'(0) = 0 for f(z) = z^2
    crit = client.post(
        COMPLEX_URL,
        json={"map_id": "quadratic", "x0": 0.0, "y0": 0.0},
    )
    assert crit.status_code == 200
    c_body = crit.json()
    _assert_no_nan_or_inf(c_body)
    assert c_body["conformal"]["point_status"] == "critical"

    # Singular point at pole f(z) = 1/z at z = 0
    sing = client.post(
        COMPLEX_URL,
        json={"map_id": "inversion", "x0": 0.0, "y0": 0.0},
    )
    assert sing.status_code == 200
    s_body = sing.json()
    _assert_no_nan_or_inf(s_body)
    assert s_body["conformal"]["point_status"] in ("singular", "numeric_limit")

    # Non-holomorphic map violates Cauchy-Riemann equations
    non_holo = client.post(
        COMPLEX_URL,
        json={"map_id": "non_holomorphic", "x0": 0.5, "y0": 0.5},
    )
    assert non_holo.status_code == 200
    nh_body = non_holo.json()
    _assert_no_nan_or_inf(nh_body)
    assert nh_body["conformal"]["is_holomorphic"] is False


# ---------------------------------------------------------------------------
# CA-02: Poles lying directly on integration contours
# ---------------------------------------------------------------------------
def test_ca_02_poles_directly_on_integration_contours() -> None:
    # Probe default contour first to read exact pole coordinates
    probe = client.post(COMPLEX_URL, json={"contour_id": "simple_poles_unit"}).json()
    poles = probe["contour"]["poles"]
    assert len(poles) >= 1
    p0 = poles[0]
    px = p0["re"] if "re" in p0 else p0["x"]
    py = p0["im"] if "im" in p0 else p0["y"]

    # Place contour center at (px - 1.0, py) with radius 1.0 so pole sits directly on boundary
    on_boundary = client.post(
        COMPLEX_URL,
        json={
            "contour_id": "simple_poles_unit",
            "contour_x": px - 1.0,
            "contour_y": py,
            "contour_r": 1.0,
        },
    )
    assert on_boundary.status_code == 200
    ob_body = on_boundary.json()
    _assert_no_nan_or_inf(ob_body)
    assert ob_body["contour"]["integral_status"] == "undefined"


# ---------------------------------------------------------------------------
# GEN-01: Seeded generation with independently verified solutions
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "module_id",
    [
        "module_2_functions_algebra",
        "module_4_trigonometry",
        "module_7_differential_calculus",
        "module_8_integral_calculus",
        "uni_linalg_matrices",
        "uni_ode_systems",
    ],
)
def test_gen_01_seeded_generation_and_verified_solutions(module_id: str) -> None:
    r1 = client.post(GENERATE_URL, json={"module_id": module_id, "seed": 20261213})
    r2 = client.post(GENERATE_URL, json={"module_id": module_id, "seed": 20261213})
    assert r1.status_code == 200 and r2.status_code == 200
    p1, p2 = r1.json(), r2.json()

    assert p1["prompt_latex"] == p2["prompt_latex"]
    assert p1["target_latex"] == p2["target_latex"]

    # Independent SymPy parse + self-equivalence check
    parsed = safe_parse_latex(p1["target_latex"])
    assert parsed is not None
    ver = client.post(
        VERIFY_URL,
        json={
            "student_latex": p1["target_latex"],
            "target_latex": p1["target_latex"],
            "require_constant_of_integration": p1["require_constant_of_integration"],
        },
    )
    assert ver.status_code == 200
    assert ver.json()["is_equivalent"] is True


# ---------------------------------------------------------------------------
# SEC-01: Timeout termination and server recovery
# ---------------------------------------------------------------------------
def test_sec_01_timeout_termination_and_server_recovery(monkeypatch: pytest.MonkeyPatch) -> None:
    import sys
    children = []
    spawn = isolation.subprocess.Popen

    def track(*args, **kwargs):
        child = spawn(*args, **kwargs)
        children.append(child)
        return child

    # Finite inert task, deliberately longer than the real execution deadline.
    with monkeypatch.context() as patch:
        patch.setattr(isolation.subprocess, "Popen", track)
        patch.setattr(isolation, "command", lambda *_: [
            sys.executable, "-I", "-c", "import time;print('READY',flush=True);time.sleep(8)"
        ])
        t0 = time.perf_counter()
        res = client.post(VERIFY_URL, json={"student_latex": "x", "target_latex": "x"})
        assert res.status_code == 408 and res.json()["code"] == "TIMEOUT"
        assert time.perf_counter() - t0 < 6
        assert len(children) == 1 and children[0].returncode == -9
        assert client.app.state.workers.diagnostics()["active"] == 0

    # Restore steady-state timeout SLA and verify immediate health + CAS recovery
    monkeypatch.undo()
    health = client.get("/health")
    assert health.status_code == 200
    recovery = client.post(VERIFY_URL, json={"student_latex": "x + x", "target_latex": "2x"})
    assert recovery.status_code == 200
    assert recovery.json()["is_equivalent"] is True
