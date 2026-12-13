"""KMT-M1 exact counterexamples, positive controls and API boundary semantics."""
import math

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def grade(left, right, **options):
    response = client.post("/api/v1/verify", json={
        "student_latex": left, "target_latex": right, **options,
    })
    assert response.status_code == 200, response.text
    return response.json()


@pytest.mark.parametrize("left,right", [
    (r"\frac{x}{100000000}", "0"),
    (r"\frac{1}{10000000000}", "0"),
    ("0.000000000001", "0"),
    ("1.00000000000000001", "1"),
    # A nonzero polynomial vanishing at the five original sample points.
    ("(100x-37)(100x-118)(100x+69)(100x-256)(100x+147)", "0"),
    ("x/x", "1"),
    ("0/x", "0"),
    (r"\frac{x^2-1}{x-1}", "x+1"),
    (r"\frac{1}{1/x}", "x"),
    (r"\frac{1}{x}-\frac{1}{x}", "0"),
    (r"\sqrt{x}^2", "x"),
    (r"\sqrt{x^2}", "x"),
    (r"\log(x)-\log(x)", "0"),
    (r"\frac{x^2-1}{x-1}=2", "x+1=2"),
    ("x/x=1", "x=x"),
    ("x^2=1", "x=1"),
    ("x(x-1)=0", "x-1=0"),
    ("0x=0", "x=0"),
])
def test_nonidentities_and_exclusions(left, right):
    result = grade(left, right)
    assert not result["is_equivalent"]
    assert result["feedback_type"] in ("incorrect", "misconception"), result


@pytest.mark.parametrize("left,right", [
    ("0.1+0.2", "0.3"),
    (r"\frac{1}{3}", r"\frac{2}{6}"),
    ("(x+2)^2", "x^2+4x+4"),
    (r"\frac{2x}{2x}", r"\frac{x}{x}"),
    (r"\frac{x^2-1}{x-1}=3", "x+1=3"),
    ("(x-2)^2=0", "x-2=0"),
    ("2x+6=0", "-x-3=0"),
    ("1=1", "x=x"),
    ("x^2+1=0", "1=0"),
    ("2x+2y=4", "x+y=2"),
    ("i^2", "-1"),
    (r"\sin(\pi)", "0"),
])
def test_exact_positive_controls(left, right):
    result = grade(left, right)
    assert result["is_equivalent"], result


def test_domain_and_presentation_are_separate():
    assert not grade("x^2+1=0", "1=0", domain="complex")["is_equivalent"]
    assert grade("x^2=0", "x=0", previous_step_latex="x=0",
                 check_mode="intermediate")["is_equivalent"]
    assert grade("x^2=0", "x=0")["misconception_code"] == "VARIABLE_NOT_ISOLATED"
    assert not grade("x/x", "1", check_mode="intermediate",
                     previous_step_latex="1")["is_equivalent"]


@pytest.mark.parametrize("left,feedback", [
    ("x^x", "indeterminate"), ("1/0", "undefined"),
    ("x+", "syntax_error"), ("x=y=z", "syntax_error"),
])
def test_ungraded(left, feedback):
    result = grade(left, "1")
    assert result["feedback_type"] == feedback and not result["is_equivalent"]


def analyze(**options):
    response = client.post("/api/v1/complex/analyze", json=options)
    assert response.status_code == 200, response.text
    return response.json()


@pytest.mark.parametrize("mapping,y", [
    ("inversion", 0), ("joukowsky", 0), ("mobius_cayley", -1),
])
def test_singular_maps(mapping, y):
    point = analyze(map_id=mapping, x0=0, y0=y)["conformal"]
    assert point["point_status"] == "singular"
    assert not point["is_holomorphic"]
    for key in ("w0", "f_prime_val", "magnification", "rotation_deg"):
        assert point[key] is None


def test_critical_and_nondifferentiable_are_distinct():
    point = analyze(map_id="quadratic", x0=0, y0=0)["conformal"]
    assert point["point_status"] == "critical" and point["is_holomorphic"]
    assert point["w0"] == point["f_prime_val"] == [0, 0]
    assert point["magnification"] == 0 and point["rotation_deg"] is None
    point = analyze(map_id="non_holomorphic", x0=1, y0=0)["conformal"]
    assert point["point_status"] == "non_holomorphic"
    assert point["w0"] == [1.5, 0]
    assert point["f_prime_val"] is point["magnification"] is point["rotation_deg"] is None


@pytest.mark.parametrize("x", [1, 0.02, 1e-7])
def test_regular_inverse_even_when_clipped(x):
    point = analyze(map_id="inversion", x0=x, y0=0)["conformal"]
    assert point["point_status"] == "regular"
    assert point["plot_clipped"] == (x < 1 / 25)
    assert point["w0"] == pytest.approx([1 / x, 0], rel=1e-12)
    assert point["f_prime_val"] == pytest.approx([-1 / x**2, 0], rel=1e-12)


@pytest.mark.parametrize("cy,radius,status,position,count,expected", [
    (0.5, 0.5, "undefined", "on_contour", 0, None),
    (0, 1, "undefined", "on_contour", 0, None),
    (-0.5, 1.5, "undefined", "on_contour", 1, None),
    (0.5, 0.5000000001, "indeterminate", "near_contour", 0, None),
    (0.5, 0.4999999999, "indeterminate", "near_contour", 0, None),
    (0.5, 0.5000001, "defined", "inside", 1, math.pi),
    (0.5, 0.4999999, "defined", "outside", 0, 0),
    (0, 2, "defined", "inside", 2, 0),
])
def test_contour_integral(cy, radius, status, position, count, expected):
    c = analyze(contour_x=0, contour_y=cy, contour_r=radius)["contour"]
    assert c["integral_status"] == status
    assert c["poles"][0]["position"] == position
    assert c["enclosed_count"] == count
    if expected is None:
        assert c["poles"][0]["inside_contour"] is None
        assert c["integral_re"] is c["integral_im"] is c["integral_latex"] is None
    else:
        assert c["integral_re"] == pytest.approx(expected, abs=6e-6)
        assert c["integral_im"] == 0



def test_ungraded_precedes_presentation_errors():
    for answer, status in (("x^x", "indeterminate"), ("1/0", "undefined")):
        assert grade(answer, "x=1")["feedback_type"] == status
    assert grade("x", "x=1")["feedback_type"] == "incorrect"
    assert grade("x", "x", check_mode="intermediate")["feedback_type"] == "indeterminate"
