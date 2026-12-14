"""Independent expected-result controls for advanced rule traces."""
import sympy as sp
from app.api.v1.solve import CustomSolveRequest, _solve_custom_expression, _derivative_teaching, _difference_of_squares


def solve(expr, op, **kw):
    return _solve_custom_expression(CustomSolveRequest(expression_latex=expr,operation=op,**kw))


def labels(r): return [s.rule_label for s in r.steps]


def test_product_and_chain():
    r=solve('x^2e^{3x}','differentiate')
    assert r.status=='solved'
    assert {'Product rule','Chain rule','Product substitution'} <= set(labels(r))
    assert r.result_latex == r'x \left(3 x + 2\right) e^{3 x}'
    assert [s.step_number for s in r.steps]==list(range(1,len(r.steps)+1))


def test_quotient():
    r=solve(r'\frac{x^2+1}{x+1}','differentiate')
    assert r.status=='solved' and {'Quotient rule','Quotient substitution'}<=set(labels(r))
    assert '(−∞, -1) ∪ (-1, ∞)' in r.message
    x=sp.Symbol('x',real=True)
    traces=_derivative_teaching((x*x+1)/(x+1),x,(x*x+2*x-1)/(x+1)**2,sp.S.Reals-sp.FiniteSet(-1))
    assert traces


def test_chain_trig():
    r=solve(r'\sin(3x)','differentiate')
    assert r.status=='solved' and 'Chain rule' in labels(r)
    assert r.result_latex==r'3 \cos{\left(3 x \right)}'


def test_chain_power():
    r=solve('(2x+1)^3','differentiate')
    assert r.status=='solved' and 'Chain rule — power' in labels(r)
    assert r.result_latex==r'6 \left(2 x + 1\right)^{2}'


def test_chain_log_domain():
    r=solve(r'\ln(2x+1)','differentiate')
    assert r.status=='solved' and 'Chain rule' in labels(r)
    assert '(-1/2, ∞)' in r.message


def test_chain_radical_domain():
    r=solve(r'\sqrt{2x+1}','differentiate')
    assert r.status=='solved' and 'Chain rule — power' in labels(r)
    assert '(-1/2, ∞)' in r.message


def test_reciprocal_power_chain():
    r=solve(r'\frac{1}{x+1}','differentiate')
    assert r.status=='solved' and 'Chain rule — power' in labels(r)


def test_mismatched_derivative_never_gets_trace():
    x=sp.Symbol('x',real=True)
    assert _derivative_teaching(x**2*sp.exp(3*x),x,sp.Integer(99),sp.S.Reals)==[]


def test_derivative_trace_rejects_wrong_domain():
    x=sp.Symbol('x',real=True)
    assert _derivative_teaching(sp.log(2*x+1),x,2/(2*x+1),sp.S.Reals)==[]


def test_quadratic_grouping():
    r=solve('2x^2-7x+3=0','solve')
    assert r.status=='solved' and set(r.exact_solutions_latex)=={r'x = \frac{1}{2}','x = 3'}
    assert {'Discriminant','Split the middle term','Rewrite the quadratic','Factor by grouping','Zero-product rule','Check a candidate'} <= set(labels(r))


def test_irrational_roots_formula():
    r=solve('x^2-2=0','solve')
    assert r.status=='solved' and 'Quadratic formula' in labels(r) and 'Split the middle term' not in labels(r)
    assert len(r.exact_solutions_latex)==2


def test_negative_discriminant_real():
    r=solve('x^2+2x+2=0','solve')
    assert r.status=='solved' and r.result_latex==r'\emptyset' and 'No real roots' in labels(r)


def test_negative_discriminant_complex():
    r=solve('x^2+2x+2=0','solve',domain='complex')
    assert r.status=='solved' and len(r.exact_solutions_latex)==2 and 'Quadratic formula' in labels(r) and 'No real roots' not in labels(r)


def test_repeated_quadratic_root():
    r=solve('x^2+2x+1=0','solve')
    assert r.status=='solved' and len(r.exact_solutions_latex)==1 and 'Discriminant' in labels(r)


def test_difference_of_squares_rational():
    r=solve(r'\frac{x^2-1}{x-1}','simplify')
    assert r.status=='solved' and r.result_latex=='x + 1' and 'Difference of two squares' in labels(r)
    assert '(−∞, 1) ∪ (1, ∞)' in r.message


def test_difference_of_squares_factor():
    r=solve('x^2-1','factor')
    assert r.status=='solved' and 'Difference of two squares' in labels(r)


def test_sum_of_squares_not_difference():
    x=sp.Symbol('x',real=True)
    assert _difference_of_squares(x*x+1,x) is None
    assert 'Difference of two squares' not in labels(solve('x^2+1','factor'))


def test_absolute_value_limit_explanation():
    r=solve(r'\frac{|x|}{x}','limit',limit_point_latex='0')
    assert r.status=='unsolvable' and 'does not exist' in r.message
    assert 'negative values' in r.steps[0].explanation and 'positive values' in r.steps[1].explanation
