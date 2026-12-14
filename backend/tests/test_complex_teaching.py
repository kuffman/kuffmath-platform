"""Exact arithmetic and domain acceptance for finite complex constants."""
import pytest
import sympy as sp
from app.api.v1.solve import (_complex_number_teaching,_complex_quadratic_teaching,CustomSolveRequest,_solve_custom_expression)
i=sp.Symbol('i'); I=sp.I
mapping={i:I}

@pytest.mark.parametrize('a,b',[(3,2),(-3,2),(-3,-2),(3,-2),(3,0),(-3,0),(0,2),(0,-2),(0,0),(sp.Rational(1,3),sp.Rational(-2,5))])
def test_cartesian_polar_quadrants(a,b):
    original=sp.Add(sp.sympify(a),sp.Mul(sp.sympify(b),i,evaluate=False),evaluate=False)
    z=a+b*I
    records,point=_complex_number_teaching(original,mapping,z)
    assert point==(float(a),float(b))
    labels={t[0] for t in records}
    assert {'Cartesian form','Complex conjugate','Modulus'}<=labels
    if a or b:
        assert {'Principal argument','Polar and exponential forms','Verify the polar components'}<=labels
    else:
        assert 'Argument of zero' in labels and 'Polar and exponential forms' not in labels

@pytest.mark.parametrize('p,q,expected',[((2,3),(1,-2),-sp.Rational(4,5)+sp.Rational(7,5)*I),((1,0),(0,2),-I/2),((1,2),(-3,4),sp.Rational(1,5)-sp.Rational(2,5)*I)])
def test_rationalization(p,q,expected):
    a,b=p;c,d=q
    n=a+b*i;den=c+d*i
    original=sp.Mul(n,sp.Pow(den,-1,evaluate=False),evaluate=False)
    records,point=_complex_number_teaching(original,mapping,expected)
    assert point==(float(sp.re(expected)),float(sp.im(expected)))
    assert 'Rationalize the denominator' in [t[0] for t in records]

@pytest.mark.parametrize('original,expected,label',[(sp.Add(2+3*i,4-5*i,evaluate=False),6-2*I,'Collect real and imaginary parts'),(sp.Mul(2+3*i,1-2*i,evaluate=False),8-I,'Multiply complex numbers')])
def test_arithmetic_steps(original,expected,label):
    records,point=_complex_number_teaching(original,mapping,expected)
    assert point is not None and label in [t[0] for t in records]

@pytest.mark.parametrize('original,result',[(2+3*i,sp.Symbol('x')+I),(2+3*i,sp.zoo),(2+3*i,1.2+I),(sp.sqrt(2),sp.sqrt(2))])
def test_unsupported_diagram(original,result):
    assert _complex_number_teaching(sp.sympify(original),mapping,sp.sympify(result))==([],None)

x=sp.Symbol('x',complex=True)
@pytest.mark.parametrize('residual,roots',[(x*x+2*x+5,sp.FiniteSet(-1+2*I,-1-2*I)),(2*x*x+2*x+3,sp.FiniteSet((-1+sp.sqrt(5)*I)/2,(-1-sp.sqrt(5)*I)/2))])
def test_quadratic_conjugates(residual,roots):
    assert [r[0] for r in _complex_quadratic_teaching(residual,x,roots)]==['Complex square root','Conjugate roots','Check sum and product']

def test_false_conjugate_certificate():
    assert _complex_quadratic_teaching(x*x+2*x+5,x,sp.FiniteSet(1+2*I,1-2*I))==[]

def solve(raw,op='simplify',domain='complex'):
    return _solve_custom_expression(CustomSolveRequest(expression_latex=raw,operation=op,domain=domain))

@pytest.mark.parametrize('raw,expected,label',[(r'\frac{2+3i}{1-2i}',(-.8,1.4),'Rationalize the denominator'),('(2+3i)(1-2i)',(8,-1),'Multiply complex numbers'),('3+2i',(3,2),'Principal argument'),('-3+2i',(-3,2),'Principal argument'),('i-i',(0,0),'Argument of zero')])
def test_parser_complex_constants(raw,expected,label):
    r=solve(raw)
    assert r.status=='solved',r.message
    assert r.complex_point==expected
    assert label in [s.rule_label for s in r.steps]

def test_parser_real_mode_unchanged():
    r=solve('3+2i',domain='real');assert r.status=='unsolvable' and r.complex_point is None

def test_parser_zero_division():
    r=solve(r'\frac{1+i}{i-i}');assert r.status!='solved' and r.complex_point is None

def test_parser_complex_quadratic():
    r=solve('x^2+2x+5=0',op='solve');assert r.status=='solved' and len(r.exact_solutions_latex)==2
    assert {'Complex square root','Conjugate roots','Check sum and product'}<={s.rule_label for s in r.steps}


# E5R: pure real inputs are complex points only in explicitly selected Complex mode.
@pytest.mark.parametrize('raw,point,label', [
    ('-5',(-5,0),'Principal argument'),
    ('5',(5,0),'Principal argument'),
    ('0',(0,0),'Argument of zero'),
    (r'\frac{-1}{2}',(-0.5,0),'Principal argument'),
    ('(3+4i)-(3+4i)',(0,0),'Argument of zero'),
])
def test_real_axis_complex_mode(raw,point,label):
    r=solve(raw)
    assert r.status=='solved',r.message
    assert r.complex_point==point
    steps={s.rule_label:s for s in r.steps}
    assert {'Cartesian form','Complex conjugate','Modulus',label}<=steps.keys()
    if point[0]<0:
        assert 'negative real axis' in steps[label].explanation
        assert r'=\pi\approx' in steps[label].expression_latex
    elif point[0]>0:
        assert 'positive real axis' in steps[label].explanation
        assert r'=0\approx' in steps[label].expression_latex
    else:
        assert 'undefined' in steps[label].explanation
        assert 'Principal argument' not in steps and 'Polar and exponential forms' not in steps

@pytest.mark.parametrize('raw',['-5','5','0'])
def test_real_axis_real_mode_no_complex_teaching(raw):
    r=solve(raw,domain='real')
    assert r.status=='solved' and r.complex_point is None
    assert not {'Cartesian form','Principal argument','Argument of zero'} & {s.rule_label for s in r.steps}
