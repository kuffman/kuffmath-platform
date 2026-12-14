"""Independent exact reference controls for bounded elementary integration teaching."""
import sympy as sp
import pytest
from app.api.v1.solve import CustomSolveRequest, _solve_custom_expression, _advanced_integration, _segment_derivation
from app.cas.equivalence import _domain

x=sp.Symbol('x',real=True)

def teach(f, F, domain=sp.S.Reals):
    got=_advanced_integration(f,x,domain,F)
    assert got is not None
    assert sp.simplify(got[0]-F)==0 or not sp.simplify(got[0]-F).has(x)
    return [s[0] for s in got[1]]

@pytest.mark.parametrize('f,F',[(x*sp.exp(2*x),x*sp.exp(2*x)/2-sp.exp(2*x)/4),((3*x+2)*sp.sin(2*x),-(3*x+2)*sp.cos(2*x)/2+3*sp.sin(2*x)/4),(x*sp.cos(2*x),x*sp.sin(2*x)/2+sp.cos(2*x)/4)])
def test_parts(f,F):
    assert {'Integration by parts','Substitute into parts formula','Evaluate remaining integral'}<=set(teach(f,F))

@pytest.mark.parametrize('f,F',[(2*x*sp.cos(x*x),sp.sin(x*x)),(2*x/(x*x+1),sp.log(x*x+1)),(sp.exp(3*x),sp.exp(3*x)/3),(2*x*(x*x+1)**3,(x*x+1)**4/4),(sp.sin(3*x),-sp.cos(3*x)/3)])
def test_substitution(f,F):
    assert {'Integration by substitution','Rewrite in the new variable','Back-substitution'}<=set(teach(f,F))

def test_equivalent_offset():
    f=2*x*(x*x+1)**3;F=x**8/4+x**6+3*x**4/2+x*x
    assert 'Equivalent antiderivative forms' in teach(f,F)

@pytest.mark.parametrize('f,F',[(1/((x-1)*(x+2)),(sp.log(sp.Abs(x-1))-sp.log(sp.Abs(x+2)))/3),((x+2)/(x-1)**2,sp.log(sp.Abs(x-1))-3/(x-1)),((x*x+1)/(x-1),x*x/2+x+2*sp.log(sp.Abs(x-1)))])
def test_partial_fractions(f,F):
    assert {'Partial fractions','Check the decomposition','Integrate a partial-fraction term'}<=set(teach(f,F,_domain(f,x,sp.S.Reals,{})))

def test_coefficients():
    f=1/((x-1)*(x+2));F=(sp.log(sp.Abs(x-1))-sp.log(sp.Abs(x+2)))/3
    assert 'Find the coefficients' in teach(f,F,_domain(f,x,sp.S.Reals,{}))

@pytest.mark.parametrize('f,F',[(sp.sin(2*x)**2,x/2-sp.sin(4*x)/8),(sp.cos(3*x)**2,x/2+sp.sin(6*x)/12)])
def test_double_angle(f,F):
    assert 'Double-angle identity' in teach(f,F)

def test_reject_wrong_primitive():
    assert _advanced_integration(x*sp.exp(2*x),x,sp.S.Reals,sp.exp(2*x)) is None

def test_reject_wrong_domain():
    assert _advanced_integration(1/((x-1)*(x+2)),x,sp.S.Reals) is None

def test_no_invented_rule():
    assert _advanced_integration(sp.exp(x*x),x,sp.S.Reals) is None

def test_definite_reference():
    f=2*x*sp.cos(x*x); val=sp.sin(1)
    got=_segment_derivation(f,x,sp.Interval.open(0,1),val)
    assert got and got[1]==val and 'Integration by substitution' in [s[0] for s in got[0]]
    assert _segment_derivation(f,x,sp.Interval.open(0,1),sp.Integer(99)) is None

def test_definite_parts():
    f=x*sp.exp(2*x); val=(sp.exp(2)+1)/4
    got=_segment_derivation(f,x,sp.Interval.open(0,1),val)
    assert got and sp.simplify(got[1]-val)==0 and 'Integration by parts' in [s[0] for s in got[0]]

def solve(raw,**kw):
    return _solve_custom_expression(CustomSolveRequest(expression_latex=raw,operation='integrate',**kw))

@pytest.mark.parametrize('raw,label',[(r'xe^{2x}','Integration by parts'),(r'2x\cos(x^2)','Integration by substitution'),(r'\frac{1}{(x-1)(x+2)}','Partial fractions'),(r'\sin^2(2x)','Double-angle identity')])
def test_parser_to_solver(raw,label):
    r=solve(raw)
    assert r.status=='solved',r.message
    assert label in [s.rule_label for s in r.steps]
    assert [s.step_number for s in r.steps]==list(range(1,len(r.steps)+1))

def test_reversed_bounds_parser():
    r=solve(r'2x\cos(x^2)',lower_bound_latex='1',upper_bound_latex='0')
    assert r.status=='solved' and r.result_latex==sp.latex(-sp.sin(1),ln_notation=True)
    assert 'Integration by substitution' in [s.rule_label for s in r.steps]
    assert 'reversed' in r.steps[-1].explanation
