"""M3 synthetic oracles. No production parser, solver or grader builds expectations."""

import cmath
import math as m

import numpy as np
import pytest
from scipy.integrate import quad

from app.api.v1 import complex_analysis as ca
from app.api.v1 import fourier as fp
from app.api.v1 import (
    generate,
    linalg,
    multivar,
    ode,
    verify,
)

pi = m.pi


@pytest.mark.parametrize(
    "left,right,domain,expected",
    [
        ("(x+1)^3", "x^3+3x^2+3x+1", "real", True),
        ("x^2+1=0", "1=0", "real", True),
        ("x^2+1=0", "1=0", "complex", False),
        ("(x-3)^2=0", "x-3=0", "real", True),
        (r"\frac{x^2-9}{x-3}=6", "x+3=6", "real", False),
        (r"\sqrt{x^2}", "x", "real", False),
        (r"\frac{1}{x-2}-\frac{1}{x-2}", "0", "real", False),
    ],
)
def test_hand_derived_sets(left, right, domain, expected):
    answer = verify._evaluate_step_sync(
        verify.VerifyStepRequest(student_latex=left, target_latex=right, domain=domain)
    )
    assert answer.feedback_type in ("correct", "incorrect", "misconception")
    assert answer.is_equivalent is expected


@pytest.mark.parametrize(
    "rows,rank,det",
    [
        ([[2, 1], [1, 2]], 2, 3),
        ([[1, 1], [1, 1.00000001]], 2, 1e-8),
        ([[1, 2], [2, 4]], 1, 0),
        ([[2, 1, 0], [0, 2, 0], [0, 0, 4]], 3, 16),
    ],
)
def test_spectrum(rows, rank, det):
    a = np.array(rows, dtype=float)
    result = linalg._analyze_matrix(linalg.MatrixAnalyzeRequest(rows=rows))
    assert result.rank == rank == np.linalg.matrix_rank(a)
    assert result.is_invertible == (rank == len(rows))
    assert result.determinant_float == pytest.approx(det, abs=1e-14, rel=1e-9)
    values = []
    for item in result.eigenvalues:
        assert item.is_real and item.eigenvector_float is not None
        v = np.array(item.eigenvector_float)
        lam = item.value_float
        values.extend([lam] * item.multiplicity)
        assert abs(np.linalg.norm(v) - 1) < 1e-5
        residual = np.linalg.norm(a @ v - lam * v) / (np.linalg.norm(a, 2) + abs(lam))
        assert residual < 2e-5
        if item.multiplicity == 2:
            assert item.geometric_multiplicity == 1
    np.testing.assert_allclose(
        sorted(values), np.sort(np.linalg.eigvals(a)), atol=1e-12
    )
    if det == 1e-8:
        assert 3.9e8 < np.linalg.cond(a) < 4.1e8
        assert np.linalg.norm(np.linalg.solve(a, [0, 1e-8])) > 1


@pytest.mark.parametrize(
    "name,f",
    [
        ("paraboloid", lambda x, y: (x * x + y * y) / 3 - 1),
        ("saddle", lambda x, y: (x * x - y * y) / 3),
        ("wave", lambda x, y: m.sin(x) * m.cos(y)),
        ("gaussian", lambda x, y: 2 * m.exp(-(x * x + y * y) / 2)),
    ],
)
def test_surface_differences(name, f):
    x, y, h = 0.6, -0.3, 1e-4
    result = multivar._analyze_multivar_surface(
        multivar.MultivarAnalyzeRequest(surface_id=name, x0=x, y0=y)
    )
    z = f(x, y)
    xx = (f(x + h, y) - 2 * z + f(x - h, y)) / h**2
    yy = (f(x, y + h) - 2 * z + f(x, y - h)) / h**2
    xy = sum(i * j * f(x + i * h, y + j * h) for i in (-1, 1) for j in (-1, 1)) / (
        4 * h * h
    )
    assert abs(result.z0_float - z) < 1e-12
    assert abs(result.grad_x_float - (f(x + h, y) - f(x - h, y)) / (2 * h)) < 1e-8
    assert abs(result.grad_y_float - (f(x, y + h) - f(x, y - h)) / (2 * h)) < 1e-8
    assert abs(result.hessian_det_float - (xx * yy - xy**2)) < 5e-7


@pytest.mark.parametrize(
    "preset,solution,reference",
    [
        ("exponential", r"e^{\frac{x}{2}}", lambda x: m.exp(x / 2)),
        ("logistic", r"\frac{3}{1 + 2 e^{- x}}", lambda x: 3 / (1 + 2 * m.exp(-x))),
        ("circle", r"\sqrt{1 - x^{2}}", lambda x: m.sqrt(1 - x * x)),
        ("isocline", r"x - 1 + 2 e^{- x}", lambda x: x - 1 + 2 * m.exp(-x)),
    ],
)
def test_initial_value(preset, solution, reference):
    model = ode._analyze_ode_and_field(ode.OdeAnalyzeRequest(ode_id=preset, x0=0, y0=1))
    assert model.particular_solution_latex == r"y{\left(x \right)} = " + solution
    for x in (-0.4, 0, 0.4):
        h = 1e-5
        at_point = ode._solve_ode_symbolic(preset, x, reference(x))[1]
        assert abs(at_point - (reference(x + h) - reference(x - h)) / (2 * h)) < 1e-8


@pytest.mark.parametrize(
    "name,f",
    [
        ("square", lambda x: 1 if x > 0 else -1),
        ("triangle", lambda x: 1 - 2 * abs(x) / pi),
        ("sawtooth", lambda x: x / pi),
        ("parabolic", lambda x: 1 - (x / pi) ** 2),
        ("rectified_sine", lambda x: abs(m.sin(x))),
    ],
)
def test_quadrature(name, f):
    data = fp._compute_fourier(name, 12)
    integral = lambda g: quad(g, -pi, pi, points=[0], epsabs=1e-11)[0] / pi
    power = integral(lambda x: f(x) ** 2) / 2
    partial = integral(f) ** 2 / 4
    assert len(data.harmonics) == 12
    for n, item in enumerate(data.harmonics, 1):
        a = integral(lambda x, n=n: f(x) * m.cos(n * x))
        b = integral(lambda x, n=n: f(x) * m.sin(n * x))
        assert item.n == n and max(abs(item.an - a), abs(item.bn - b)) <= 5.1e-7
        partial += (a * a + b * b) / 2
    assert abs(data.parseval_exact - power) < 6e-7
    assert abs(data.parseval_partial - partial) < 6e-7 and partial <= power + 1e-12


@pytest.mark.parametrize(
    "preset", ["heat_plucked", "heat_step", "wave_standing", "wave_plucked"]
)
def test_modes(preset):
    heat = preset.startswith("heat")

    def profile(x):
        return {
            "heat_plucked": min(x, pi - x),
            "heat_step": float(pi / 4 <= x <= 3 * pi / 4),
            "wave_standing": m.sin(x) + 0.45 * m.sin(3 * x),
            "wave_plucked": min(3 * x / pi, 1.5 * (pi - x) / pi),
        }[preset]

    initial = np.array(
        [
            2
            / pi
            * quad(
                lambda x, n=n: profile(x) * m.sin(n * x),
                0,
                pi,
                points=[pi / 4, pi / 3, pi / 2, 3 * pi / 4],
            )[0]
            for n in range(1, 13)
        ]
    )
    n = np.arange(1, 13)
    previous = m.inf
    for t in (0, 0.2, 0.9):
        model = fp._compute_pde(preset, 1, t, 12)
        coeff = np.array([a.current_coeff for a in model.modal_weights])
        expected = initial * (np.exp(-n * n * t) if heat else np.cos(n * t))
        np.testing.assert_allclose(coeff, expected, atol=5.1e-7, rtol=0)
        assert (
            len(model.u_current) == 161
            and model.u_current[0] == model.u_current[-1] == 0
        )
        exact = expected @ np.sin(np.outer(n, np.linspace(0, pi, 161)))
        np.testing.assert_allclose(model.u_current, exact, atol=1.2e-5, rtol=0)
        if heat:
            assert np.linalg.norm(coeff) < previous
            previous = np.linalg.norm(coeff)
        else:
            velocity = -n * initial * np.sin(n * t)
            assert (
                abs(np.sum(velocity**2 + (n * coeff) ** 2) - np.sum((n * initial) ** 2))
                < 5e-5
            )


@pytest.mark.parametrize(
    "name,f",
    [
        ("simple_poles_unit", lambda z: 1 / (z * z + 1)),
        ("double_pole", lambda z: cmath.exp(z) / (z - 1) ** 2),
        ("rational_pair", lambda z: (2 * z + 3) / (z * (z - 2))),
        ("trig_singularity", lambda z: cmath.sin(z) / z**4),
    ],
)
def test_direct_contour(name, f):
    center = 0.7j if name == "simple_poles_unit" else 1 if name == "double_pole" else 0
    radius = 0.75
    dz = [radius * cmath.exp(2j * pi * k / 512) for k in range(512)]
    ref = sum(f(center + d) * d for d in dz) * 2j * pi / 512
    data = ca._compute_contour(name, center.real, center.imag, radius)
    assert data.integral_status == "defined"
    assert abs(complex(data.integral_re, data.integral_im) - ref) < 8e-6


# The JSON freezes question inputs only. These keys were derived by hand
# from those questions, without SymPy, the production parser or grader.
KEYS = {
    "module_1_indices_surds": "x = -2",  # 2x-3=x-5
    "module_2_functions_algebra": "x = -3",  # 3x-5=2x-8
    "module_3_coordinate_geometry": "y = 4 - 3 x",  # delta y / delta x = -6/2
    "module_4_trigonometry": r"\sqrt{3}",  # two sqrt(3)/2 terms
    "module_5_vectors_matrices": str(-4 * 1 + 6 * (-3)),
    "module_6_complex_binomial": str(int(((1 + 2j) * (1 - 2j)).real)),
    "module_7_differential_calculus": r"10 \left(2 x - 3\right)^{4}",  # 5*2
    "module_8_integral_calculus": r"x^{3} + 3 x^{2} + x + C",  # derivative 3x²+6x+1
    "uni_linalg_matrices": str(1 * 2 + (-2) * 1 + 2 * 0),
    "uni_multivar_calc": "2",  # 2*(1/2)*(2²/2)
    "uni_ode_systems": "x",  # divergence 4x-3x
    "uni_fourier_pde": r"\frac{8}{\pi}",  # integral of sin over [0,pi] = 2
    "uni_complex_analysis": r"4 i \pi",  # residue 2 at 1 inside radius 2
    "igcse_1_number": '60',
    "igcse_2_algebra": '3 n - 2',
    "igcse_3_geometry": '36 \\pi',
    "igcse_4_trig_vectors": '7',
    "igcse_5_prob_stats": '\\frac{1}{12}',
    "alevel_p1_pure": '10',
    "alevel_p3_pure": '5',
    "alevel_m1_mechanics": '\\frac{9}{2}',
    "alevel_s1_stats": '4',
    "alevel_s2_stats": '\\frac{2}{e^{2}}',
}


@pytest.mark.parametrize("module", KEYS)
def test_answer_key(module):
    import json
    from pathlib import Path

    raw_prompts = json.loads(Path(__file__).with_name("seed42.json").read_text())
    prompts = (
        {
            item["module_id"]: [item["prompt_text"], item["prompt_latex"]]
            for item in raw_prompts
        }
        if isinstance(raw_prompts, list)
        else raw_prompts
    )
    assert set(KEYS) == set(prompts) == set(generate.GENERATORS)
    request = generate.GenerateProblemRequest(module_id=module, seed=42)
    q = generate._generate_problem(request)
    assert q == generate._generate_problem(request)
    assert [q.prompt_text, q.prompt_latex] == prompts[module]
    assert q.target_latex == KEYS[module]


def test_cambridge_mark_schemes_and_total_marks() -> None:
    from app.api.v1.generate import GENERATORS, GenerateProblemRequest, _generate_problem

    for module_id in GENERATORS:
        prob = _generate_problem(GenerateProblemRequest(module_id=module_id, seed=42))
        assert len(prob.mark_scheme) >= 3
        assert prob.total_marks == sum(step.marks for step in prob.mark_scheme)
        assert [step.step_index for step in prob.mark_scheme] == list(range(1, len(prob.mark_scheme) + 1))
        if module_id.startswith(("igcse_", "alevel_")):
            assert prob.total_marks >= 3
            assert any(step.mark_code.startswith("M") for step in prob.mark_scheme)
            assert any(step.mark_code.startswith("A") for step in prob.mark_scheme)
