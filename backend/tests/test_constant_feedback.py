import pytest
import sympy as sp
from app.cas.misconceptions import _build_numerical_counterexample as witness, classify_misconception
from app.cas.equivalence import check_equivalence
x,e,pi,i=sp.symbols('x e pi i')

@pytest.mark.parametrize('target',[13*e**6,pi,2*i,sp.E,sp.pi,sp.I])
def test_scalar_has_no_substitution_witness(target):
    assert witness(sp.S.Zero,target, 'complex') is None

@pytest.mark.parametrize('target,expected',[(e*x,'2 e'),(pi*x,'2 \\pi'),(i*x,'2 i')])
def test_mixed_expression_uses_constants(target,expected):
    result=witness(sp.S.Zero,target,'complex')
    assert result and 'x = 2' in result and expected in result
    assert not any(f'{c} =' in result for c in ('e','pi','i',r'\pi'))

def test_original_hole_not_sampled():
    target=sp.Mul(x-2,sp.Pow(x-2,-1,evaluate=False),evaluate=False)
    result=witness(sp.S.Zero,target)
    assert result and 'x = 3' in result

def test_real_domain_no_invalid_witness():
    assert witness(sp.S.Zero,i*x,'real') is None

def test_identical_expressions_no_witness():
    assert witness(e*x,sp.E*x) is None

def test_ordinary_variable_still_sampled():
    assert 'x = 2' in witness(x,x+1)

def test_correct_euler_equivalence_unchanged():
    assert check_equivalence(e**2,sp.exp(2)).is_equivalent

def test_scalar_diagnosis_no_spurious_assignment():
    result=classify_misconception(sp.S.Zero,13*e**6)
    assert result is None or result.counterexample_latex is None

@pytest.mark.parametrize('student,target,domain,correct,has_witness',[
    ('0','13e^{6}','real',False,False),
    ('7e^{2}','7e^{2}','real',True,False),
    ('0',r'\pi','real',False,False),
    ('0','i','complex',False,False),
    ('0','e*x','real',False,True),
    ('x','x+1','real',False,True),
])
def test_request(student,target,domain,correct,has_witness):
    from app.api.v1.verify import VerifyStepRequest,_evaluate_step_sync
    result=_evaluate_step_sync(VerifyStepRequest(student_latex=student,target_latex=target,domain=domain))
    assert result.is_equivalent is correct
    assert result.feedback_type in (('correct',) if correct else ('incorrect','misconception'))
    assert bool(result.counterexample_latex)==has_witness
    assert not any(f'{c} =' in (result.counterexample_latex or '') for c in ('e','i',r'\pi'))
