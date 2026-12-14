"""Exact family, interval and identity controls; no numerical root search."""
import pytest
import sympy as sp
from app.api.v1.solve import (_trig_equation_teaching,_tangent_domain,_trig_identity_teaching,
    _simple_tangent_original,CustomSolveRequest,_solve_custom_expression)
x=sp.Symbol('x',real=True)
pi=sp.pi

def roots(f,bounds=None,domain=sp.S.Reals):
    got=_trig_equation_teaching(f,x,domain,bounds)
    assert got is not None
    return got

@pytest.mark.parametrize('f,expected',[
    (sp.sin(x)-sp.Rational(1,2),{pi/6,5*pi/6}),
    (sp.sin(2*x)-sp.Rational(1,2),{pi/12,5*pi/12,13*pi/12,17*pi/12}),
    (sp.cos(x)-1,{sp.S.Zero,2*pi}),
    (sp.cos(x)+1,{pi}),
    (sp.sin(x)-1,{pi/2}),
    (sp.sin(x)+1,{3*pi/2}),
    (sp.sin(x)-2,set()),
    (sp.sin(-2*x)-sp.Rational(1,2),{7*pi/12,11*pi/12,19*pi/12,23*pi/12}),
    (sp.sin(x+pi/2),{pi/2,3*pi/2}),
])
def test_closed_interval(f,expected):
    got,_=roots(f,(sp.S.Zero,2*pi))
    assert got==sp.FiniteSet(*expected)

@pytest.mark.parametrize('f,expected',[(sp.tan(x)-1,{pi/4,5*pi/4}),(sp.tan(2*x)-1,{pi/8,5*pi/8,9*pi/8,13*pi/8})])
def test_tangent_interval(f,expected):
    t=next(iter(f.atoms(sp.tan))).args[0]
    assert roots(f,(sp.S.Zero,2*pi),_tangent_domain(t,x))[0]==sp.FiniteSet(*expected)

def test_auxiliary_angle():
    f=3*sp.sin(x)+4*sp.cos(x)-2
    got,records=roots(f,(sp.S.Zero,2*pi)); a=sp.atan(sp.Rational(4,3)); b=sp.asin(sp.Rational(2,5))
    assert got==sp.FiniteSet(pi-b-a,2*pi+b-a)
    assert {'Auxiliary-angle amplitude','Auxiliary-angle phase','Compound-angle identity','Restrict to the closed interval'}<={r[0] for r in records}

def test_auxiliary_quadrant():
    f=-3*sp.sin(x)+4*sp.cos(x)-2
    got,_=roots(f,(sp.S.Zero,2*pi))
    a=sp.atan(sp.Rational(4,3)); b=sp.asin(sp.Rational(2,5))
    assert got==sp.FiniteSet(a-b,pi+a+b)
    assert all(sp.simplify(sp.expand_trig(f.subs(x,r)))==0 for r in got)

def test_general_family():
    f=sp.sin(2*x)-sp.Rational(1,2); got,records=roots(f)
    assert isinstance(got,sp.Union) and len(got.args)==2
    assert got.contains(pi/12)==sp.S.true and got.contains(5*pi/12+3*pi)==sp.S.true
    assert got.contains(pi/2)==sp.S.false
    assert 'General solutions and periodicity' in [r[0] for r in records]

def test_degenerate_family():
    got,_=roots(sp.cos(x)-1)
    assert isinstance(got,sp.ImageSet)
    assert got.contains(4*pi)==sp.S.true

def test_reject_restricted_domain():
    assert _trig_equation_teaching(sp.sin(x),x,sp.S.Reals-sp.FiniteSet(0)) is None

def test_reject_nonlinear_angle():
    assert _trig_equation_teaching(sp.sin(x*x),x,sp.S.Reals) is None

def test_reject_mixed_angles():
    assert _trig_equation_teaching(sp.sin(x)+sp.cos(2*x),x,sp.S.Reals) is None

def test_tangent_hidden_pole_not_bypassed():
    r=sp.Mul(sp.tan(x),sp.Pow(x-1,-1,evaluate=False),evaluate=False)
    assert _simple_tangent_original(r,x,{}) is None

def test_tangent_zero_power_not_bypassed():
    r=sp.Mul(sp.tan(x),sp.Pow(x,0,evaluate=False),evaluate=False)
    assert _simple_tangent_original(r,x,{}) is None

@pytest.mark.parametrize('f,label',[(sp.sin(x+pi/6),'Compound-angle identity'),(sp.cos(2*x),'Double-angle identity')])
def test_identities(f,label):
    assert label in [r[0] for r in _trig_identity_teaching(f,x,sp.S.Reals)]

def solve(raw,op='solve',**kw):
    return _solve_custom_expression(CustomSolveRequest(expression_latex=raw,operation=op,**kw))

@pytest.mark.parametrize('raw,label',[(r'\sin(2x)=\frac{1}{2}','General solutions and periodicity'),(r'3\sin(x)+4\cos(x)=2','Auxiliary-angle phase'),(r'\tan(x)=1','Isolate tangent')])
def test_parser_to_general(raw,label):
    r=solve(raw)
    assert r.status=='solved',r.message
    assert label in [s.rule_label for s in r.steps]

def test_parser_to_interval():
    r=solve(r'\sin(2x)=\frac{1}{2}',lower_bound_latex='0',upper_bound_latex=r'2\pi')
    assert r.status=='solved',r.message
    assert len(r.exact_solutions_latex)==4 and 'Restrict to the closed interval' in [s.rule_label for s in r.steps]

def test_parser_tangent_interval():
    r=solve(r'\tan(x)=1',lower_bound_latex='0',upper_bound_latex=r'2\pi')
    assert r.status=='solved',r.message
    assert len(r.exact_solutions_latex)==2

def test_parser_auxiliary_interval():
    r=solve(r'3\sin(x)+4\cos(x)=2',lower_bound_latex='0',upper_bound_latex=r'2\pi')
    assert r.status=='solved',r.message
    assert len(r.exact_solutions_latex)==2

@pytest.mark.parametrize('kw',[{'lower_bound_latex':'0'},{'lower_bound_latex':'1','upper_bound_latex':'0'},{'lower_bound_latex':'0','upper_bound_latex':'10000'}])
def test_invalid_bounds(kw):
    assert solve(r'\sin(2x)=\frac{1}{2}',**kw).status=='unsolvable'

def test_unsupported_interval_never_unrestricted():
    assert solve('x^2-2=0',lower_bound_latex='0',upper_bound_latex='1').status=='unsolvable'

def test_parser_expand():
    r=solve(r'\sin(x+\frac{\pi}{6})',op='expand')
    assert r.status=='solved' and 'Compound-angle identity' in [s.rule_label for s in r.steps]
    assert r.result_latex!=r.parsed_latex

def test_parser_identity():
    r=solve(r'\sin^2(x)+\cos^2(x)',op='simplify')
    assert r.status=='solved' and r.result_latex=='1' and 'Trigonometric identity check' in [s.rule_label for s in r.steps]

# E4R: preserve both tangent zeros and poles before cancellation.
from app.api.v1.solve import _sine_over_tangent_certificate

@pytest.mark.parametrize('angle', [x, 2*x, x+pi/6, -2*x+pi/3])
def test_sine_over_tangent_domain(angle):
    raw=sp.Mul(sp.sin(angle,evaluate=False),sp.Pow(sp.tan(angle,evaluate=False),-1,evaluate=False),evaluate=False)
    cert=_sine_over_tangent_certificate(raw,x,{})
    assert cert is not None
    t,allowed,result=cert
    assert t==angle and result==sp.cos(angle)
    m,b=sp.Poly(angle,x).all_coeffs()
    for n in range(-2,3):
        assert allowed.contains((n*pi/2-b)/m)==sp.S.false
        assert allowed.contains((n*pi/2+pi/4-b)/m)==sp.S.true

@pytest.mark.parametrize('raw', [sp.sin(x)/sp.tan(2*x), sp.sin(x*x)/sp.tan(x*x), sp.sin(x)/sp.tan(x)/(x-1)])
def test_sine_over_tangent_reject_other_structures(raw):
    assert _sine_over_tangent_certificate(raw,x,{}) is None

def test_sine_over_tangent_hidden_angle_domain():
    # Unevaluated x/x inside an otherwise affine argument must not be erased.
    angle=sp.Add(x,sp.Mul(x,sp.Pow(x,-1,evaluate=False),evaluate=False),evaluate=False)
    raw=sp.Mul(sp.sin(angle,evaluate=False),sp.Pow(sp.tan(angle,evaluate=False),-1,evaluate=False),evaluate=False)
    assert _sine_over_tangent_certificate(raw,x,{}) is None

def test_parser_sine_over_tangent():
    r=solve(r'\frac{\sin(x)}{\tan(x)}',op='simplify')
    assert r.status=='solved',r.message
    assert r.result_latex==sp.latex(sp.cos(x),ln_notation=True)
    assert 'Original allowed domain' in r.message
    assert [s.rule_label for s in r.steps]==['Original domain','Tangent quotient identity','Cancel the nonzero factor','Verified identity on the original domain']
    assert all('\\mathbb{Z}' in r.steps[i].expression_latex for i in (0,3))
