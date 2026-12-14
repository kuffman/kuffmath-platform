"""Focused acceptance of teaching traces, not just solver status."""
import sympy as sp
from app.api.v1.solve import CustomSolveRequest, _solve_custom_expression, _segment_derivation


def solve(expr, op, **kw):
    return _solve_custom_expression(CustomSolveRequest(expression_latex=expr,operation=op,**kw))


def integrate(expr, a="0", b="1"):
    return solve(expr,"integrate",lower_bound_latex=a,upper_bound_latex=b)


def labels(r):
    return [s.rule_label for s in r.steps]


def test_divergent_teaching_trace():
    r=integrate(r"\frac{1}{x^2}")
    assert r.status=="unsolvable" and "diverges;" in r.message
    assert r.result_latex is None
    assert labels(r)==["Integration interval","Power rule","Verify the antiderivative","Endpoint limits","Subtract endpoint values","Divergence"]
    assert r"- \frac{1}{x}" in r.steps[1].expression_latex
    assert r"-\infty" in r.steps[3].expression_latex or r"- \infty" in r.steps[3].expression_latex
    assert r.steps[4].expression_latex.endswith(r"\infty")
    assert [s.step_number for s in r.steps]==list(range(1,7))


def test_convergent_teaching_trace():
    r=integrate(r"\frac{1}{\sqrt{x}}")
    assert r.status=="solved" and r.result_latex=="2"
    assert "Power rule" in labels(r) and "Endpoint limits" in labels(r)
    assert r"2 \sqrt{x}" in r.steps[1].expression_latex
    assert r.steps[4].expression_latex.endswith("=2")


def test_reciprocal_ln_and_domain():
    r=solve(r"\frac{1}{x}","integrate")
    assert r.status=="solved" and r"\ln" in r.result_latex and r"\log" not in r.result_latex
    assert r"\left|" in r.result_latex and r.result_latex.endswith("+ C")
    assert "(−∞, 0) ∪ (0, ∞)" in r.message and "Union(" not in r.message
    assert "Original domain" in labels(r) and "Verified antiderivative" in labels(r)


def test_reversed_bounds_orientation():
    r=integrate("x","2","0")
    assert r.status=="solved" and r.result_latex=="-2"
    assert "reversed" in r.steps[-1].explanation.lower()
    assert any(s.expression_latex.endswith("=2") for s in r.steps if s.rule_label=="Subtract endpoint values")


def test_interior_pole_no_principal_value():
    r=integrate(r"\frac{1}{x}","-1","1")
    assert r.status=="unsolvable" and r.result_latex is None
    assert "Divergence" in labels(r)


def test_undefined_real_input_not_given_fake_steps():
    r=integrate(r"\sqrt{-1}")
    assert r.status!="solved" and "Divergence" not in labels(r)
    assert not r.steps


def test_excluded_root_reason():
    r=solve(r"\frac{x^2-1}{x-1}=2","solve")
    assert r.status=="solved" and r.result_latex==r"\emptyset"
    assert labels(r)==["Allowed domain","Standard form","Apply the original domain"]


def test_factorized_quadratic_and_checks():
    r=solve("x^2-5*x+6=0","solve")
    assert r.status=="solved" and len(r.exact_solutions_latex)==2
    assert "Factorization" in labels(r) and labels(r).count("Check a candidate")==2


def test_cancel_preserves_original_domain():
    r=solve(r"\frac{x^2-1}{x-1}","simplify")
    assert r.status=="solved" and r.result_latex=="x + 1"
    assert "(−∞, 1) ∪ (1, ∞)" in r.message
    assert "Factor numerator and denominator" in labels(r) and "Original domain" in labels(r)


def test_derivative_teaching_equation():
    r=solve("x^3+2*x","differentiate")
    assert r.status=="solved" and "power rule" in r.steps[0].explanation
    assert r"\frac{d}{dx}" in r.steps[0].expression_latex


def test_nonexistent_limit_shows_both_sides():
    r=solve(r"\frac{|x|}{x}","limit",limit_point_latex="0")
    assert r.status=="unsolvable" and "does not exist" in r.message
    assert labels(r)==["Left-hand limit","Right-hand limit"]
    assert r.steps[0].expression_latex.endswith("=-1") and r.steps[1].expression_latex.endswith("=1")


def test_derivation_not_invented_for_mismatching_integral():
    x=sp.Symbol("x",real=True)
    assert _segment_derivation(x,x,sp.Interval.open(0,1),sp.Integer(999)) is None



def test_impossible_real_equation_preserves_residual():
    r=solve("x^2+1=0","solve")
    assert r.status=="solved" and r.result_latex==r"\emptyset"
    assert "Standard form" in labels(r)
    assert "x^{2} + 1" in r.steps[1].expression_latex
    assert "False" not in r.steps[1].expression_latex


def test_constant_contradiction_preserves_residual():
    r=solve("1=0","solve")
    assert r.status=="solved" and r.result_latex==r"\emptyset"
    assert r.steps[1].expression_latex.endswith("=1=0")


def test_identity_retains_all_real_values():
    r=solve("x=x","solve")
    assert r.status=="solved" and r.result_latex==r"x\in \mathbb{R}"
    assert r.steps[1].expression_latex.endswith("=0=0")


def test_identity_with_excluded_point_retains_original_domain():
    r=solve(r"\frac{x}{x}=1","solve")
    assert r.status=="solved" and "No solution" not in r.message
    assert r"\cup" in r.result_latex and "0" in r.result_latex
    assert "(−∞, 0) ∪ (0, ∞)" in r.message
    assert r.steps[1].expression_latex.endswith("=0=0")
