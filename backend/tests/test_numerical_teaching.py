"""Reference cases for bounded numerical teaching; separate parser smoke tests."""
import pytest
import sympy as sp
from app.api.v1.solve import _numerical_teaching, CustomSolveRequest, _solve_custom_expression
from app.cas.equivalence import Unsupported
x=sp.Symbol('x'); R=sp.Rational

def calc(f,op,a,b=None,n=8):
    return _numerical_teaching(sp.sympify(f),op,sp.sympify(a),None if b is None else sp.sympify(b),n)

@pytest.mark.parametrize('f,a,b,n,expected',[
 (x*x-2,1,2,4,r'x\approx 1.406250000000,\quad x_*\in[\frac{11}{8},\frac{23}{16}]'),
 (x*x-4,2,3,4,'x=2'),(x*x-4,1,2,4,'x=2'),(x-2,1,3,4,'x=2'),
 (0,1,3,4,r'x\in[1,3]'),(x*x, -1,1,4,None), (x*x+1,-1,1,4,None),
 (2*x-3,0,1,4,None),
])
def test_bisection(f,a,b,n,expected):
    result,steps,message=calc(f,'bisection',a,b,n)
    assert result==expected
    assert steps and message

def test_bisection_certificate():
    result,steps,message=calc(x*x-2,'bisection',1,2,4)
    assert steps[-1][2]==r'x_*\in[\frac{11}{8},\frac{23}{16}],\quad |x_*-\frac{45}{32}|\le \frac{1}{32}'
    assert 'not an exact or unique root' in message

@pytest.mark.parametrize('g,a,n,expected',[
 ((x+2)/2,0,4,'x_{4}\\approx 1.875000000000'),
 (1-x,0,4,'x_{4}\\approx 0.000000000000'),
 (2*x,1,8,None),
 (x,3,2,'x_{2}\\approx 3.000000000000'),
 (R(1,3),0,2,'x_{2}\\approx 0.333333333333'),
 ((x*x+2)/3,0,2,'x_{2}\\approx 0.814814814815'),
])
def test_iteration(g,a,n,expected):
    result,steps,message=calc(g,'iterate',a,n=n)
    assert result==expected
    assert 'root' in message
    if result: assert 'not certified' in message

@pytest.mark.parametrize('f,a,b,n,expected,delta',[
 (x*x,0,2,4,r'T=\frac{11}{4}\approx 2.750000000000',r'T-I=\frac{1}{12}'),
 (-x*x,0,2,4,r'T=- \frac{11}{4}\approx -2.750000000000',r'T-I=- \frac{1}{12}'),
 (2*x+1,0,2,4,r'T=6\approx 6.000000000000','T-I=0'),
 (3,0,2,1,r'T=6\approx 6.000000000000','T-I=0'),
 (x*x,0,1,1,r'T=\frac{1}{2}\approx 0.500000000000',r'T-I=\frac{1}{6}'),
])
def test_trapezium(f,a,b,n,expected,delta):
    result,steps,_=calc(f,'trapezium',a,b,n)
    assert result==expected
    assert delta in steps[-1][2]

@pytest.mark.parametrize('f,op,a,b,n',[
 (1/x,'bisection',-1,1,4),(sp.sin(x),'iterate',1,None,4),
 (x**5,'trapezium',0,1,4),(x,'bisection',2,1,4),(x,'trapezium',1,1,4),
 (x,'iterate',1,2,4),(x,'bisection',0,1,21),(x,'iterate',101,None,4),
 (sp.Mul(x,sp.Pow(x,-1,evaluate=False),evaluate=False),'bisection',-1,1,4),
])
def test_refusal(f,op,a,b,n):
    with pytest.raises(Unsupported): calc(f,op,a,b,n)

def solve(raw,op,a,b=None,n=4,domain='real',variable='x'):
    return _solve_custom_expression(CustomSolveRequest(expression_latex=raw,operation=op,lower_bound_latex=a,upper_bound_latex=b,numerical_steps=n,domain=domain,variable=variable))

@pytest.mark.parametrize('raw,op,a,b,status',[
 ('x^2-2','bisection','1','2','solved'),('x^2','bisection','-1','1','unsolvable'),
 ('x-2','bisection','1','3','solved'),(r'\frac{x+2}{2}','iterate','0',None,'solved'),
 ('x^2','trapezium','0','2','solved'),('x^2','trapezium','0.5','2','solved'),
 (r'\frac{1}{x}','bisection','-1','1','unsolvable'),('x^2','trapezium','1',None,'unsolvable'),
 ('x^2','iterate','0','1','unsolvable'),('x=2','bisection','1','3','unsolvable'),
])
def test_parser(raw,op,a,b,status):
    assert solve(raw,op,a,b).status==status

@pytest.mark.parametrize('domain,variable',[('complex','x'),('real','y')])
def test_mode(domain,variable):
    assert solve('x^2','trapezium','0','1',domain=domain,variable=variable).status=='unsolvable'
