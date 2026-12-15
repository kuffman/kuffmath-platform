"""Independent exact expected families, domain refusals and actual LaTeX request tests."""
import pytest
import sympy as sp
from app.api.v1.solve import _separable_ode_teaching, CustomSolveRequest, _solve_custom_expression
from app.cas.equivalence import Unsupported, Undefined
x,y=sp.symbols('x y')

@pytest.mark.parametrize('rhs,ic,expected',[
 (2*x,None,r'y=C + x^{2},\quad C\in\mathbb R'),
 (2*x,(sp.S.Zero,sp.Integer(3)),r'y=x^{2} + 3'),
 (2*x*y,None,r'y=C e^{x^{2}},\quad C\in\mathbb R'),
 (2*x*y,(sp.S.Zero,sp.Integer(3)),r'y=3 e^{x^{2}}'),
 (2*x*y,(sp.S.Zero,sp.Integer(-3)),r'y=- 3 e^{x^{2}}'),
 (2*x*y,(sp.S.Zero,sp.S.Zero),'y=0'),
 (-y,(sp.S.Zero,sp.Integer(2)),r'y=2 e^{- x}'),
 (2*x/y,None,r'y=\pm \sqrt{C + 2 x^{2}},\quad C + 2 x^{2}>0'),
 (2*x/y,(sp.S.Zero,sp.Integer(2)),r'y=\sqrt{2 x^{2} + 4},\quad 2 x^{2} + 4>0'),
 (2*x/y,(sp.S.Zero,sp.Integer(-2)),r'y=- \sqrt{2 x^{2} + 4},\quad 2 x^{2} + 4>0'),
 (2*x*y**2,None,r'y=\frac{1}{C - x^{2}},\quad C - x^{2}\ne0;\quad y=0'),
 (2*x*y**2,(sp.S.Zero,sp.Integer(2)),r'y=\frac{1}{\frac{1}{2} - x^{2}},\quad \frac{1}{2} - x^{2}\ne0'),
 (2*x*y**2,(sp.S.Zero,sp.S.Zero),'y=0'),
 (sp.S.Zero,None,r'y=C,\quad C\in\mathbb R'),
 (sp.S.Zero,(sp.S.One,sp.Integer(4)),'y=4'),
 (2*x*y,(sp.S.One,sp.Integer(2)),r'y=2 e^{x^{2} - 1}'),
])
def test_exact_families(rhs,ic,expected):
    result,records,condition=_separable_ode_teaching(rhs,ic)
    assert result==expected
    labels={r[0] for r in records}
    assert 'Verify the solution family' in labels
    if ic is not None: assert 'Verify the initial value and differential equation' in labels
    assert condition

@pytest.mark.parametrize('rhs',[x+y,sp.sin(x)*y,x**5*y,y**3,1/x,y/(x+1),sp.Symbol('a')*y,sp.Mul(y,sp.Pow(y,-1,evaluate=False),evaluate=False),sp.Pow(y,0,evaluate=False),sp.Mul(0,sp.Pow(y,-1,evaluate=False),evaluate=False),sp.Pow(x+y,2,evaluate=False)])
def test_unsupported_structure(rhs):
    with pytest.raises(Unsupported): _separable_ode_teaching(rhs)

def test_singular_initial_value():
    with pytest.raises(Undefined): _separable_ode_teaching(x/y,(sp.S.Zero,sp.S.Zero))

def solve(raw,lo=None,hi=None,domain='real',variable='x'):
    return _solve_custom_expression(CustomSolveRequest(expression_latex=raw,operation='ode',domain=domain,variable=variable,lower_bound_latex=lo,upper_bound_latex=hi))

@pytest.mark.parametrize('raw,lo,hi,expected',[
 ('2*x',None,None,r'y=C + x^{2},\quad C\in\mathbb R'),
 ('2*x*y','0','3',r'y=3 e^{x^{2}}'),
 (r'\frac{2*x}{y}','0','-2',r'y=- \sqrt{2 x^{2} + 4},\quad 2 x^{2} + 4>0'),
 ('2*x*y^2','0','0','y=0'),
 ('-y','0','2',r'y=2 e^{- x}'),
 ('0','1','4','y=4'),
])
def test_parser_ode(raw,lo,hi,expected):
    r=solve(raw,lo,hi)
    assert r.status=='solved',r.message
    assert r.result_latex==expected

@pytest.mark.parametrize('raw,lo,hi,domain,variable',[
 ('2*x*y','0',None,'real','x'),('2*x*y',None,'2','real','x'),
 ('2*x*y','0','2','complex','x'),('2*x*y',None,None,'real','y'),
 (r'\frac{2*x}{y}','0','0','real','x'),('x+y',None,None,'real','x'),
 (r'\frac{x}{x}*y',None,None,'real','x'),('2*x*y','x','1','real','x'),
 ('2*x*y','0','101','real','x'),('y=2*x*y',None,None,'real','x'),
])
def test_parser_refusal(raw,lo,hi,domain,variable):
    assert solve(raw,lo,hi,domain,variable).status!='solved'
