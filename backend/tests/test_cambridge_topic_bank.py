"""Local M8.8 focused generation checks; no network or deployment."""
import random
import pytest
import sympy as sp
from pydantic import ValidationError
from app.api.v1.cambridge_bank import TOPICS_BY_MODULE, LEVELS, make_question
from app.api.v1.generate import GenerateProblemRequest, _generate_problem, GENERATORS

PAIRS = [(m, t) for m, ts in TOPICS_BY_MODULE.items() for t in ts]

@pytest.mark.parametrize('module,topic', PAIRS)
@pytest.mark.parametrize('difficulty', list(LEVELS))
def test_topic_and_difficulty(module, topic, difficulty):
    prompts = set()
    for seed in range(8):
        request = GenerateProblemRequest(module_id=module, topic_id=topic, difficulty=difficulty, seed=seed)
        result = _generate_problem(request)
        assert result.module_id == module and result.syllabus_topic_id == topic
        assert result.practice_difficulty == difficulty
        assert result.total_marks == sum(s.marks for s in result.mark_scheme) == 2
        assert result.mark_scheme[-1].working_latex == result.target_latex
        assert result.hint_text and result.target_latex and result.prompt_latex
        assert len(result.target_latex) <= 500
        assert 'nan' not in result.target_latex and r'\infty' not in result.target_latex
        assert result.model_dump() == _generate_problem(request).model_dump()
        prompts.add((result.prompt_text,result.prompt_latex))
    assert len(prompts) > 1

class LowestRng:
    def randint(self,lo,hi): return lo
    def choice(self,items): return items[0]

R=sp.Rational
# Independently calculated fixture answers for the lowest parameter values.
FOUNDATION = [-1,R(-1,2),1,sp.pi,1,42,4,3,1,sp.log(2)/2,sp.sqrt(8),4*sp.exp(2),(sp.exp(2)-1)/2,R(3,2),4,2*sp.exp(2),sp.sqrt(8),10,3,R(4,3),11,2,R(21,4),15,R(1,6),R(1,4),R(1,2)]
CHALLENGE = [R(4,5),27,-2,5,R(4,45),10,736,R(67,3),5,1,R(28,45),R(1,3),5*(sp.exp(2)+1)/4,R(19,4),R(13,30),R(2,11),R(7,2),100/(2+sp.sqrt(3)),R(8,3),R(3,2),R(5,3),R(49,5),sp.sqrt(91)/4,282240,R(1,2),R(1,2),R(1,2)/sp.sqrt(21)]

@pytest.mark.parametrize('index', range(27))
@pytest.mark.parametrize('difficulty,expected', [('foundation',FOUNDATION),('challenge',CHALLENGE)])
def test_independent_answer_fixtures(index,difficulty,expected):
    module,topic=PAIRS[index]
    result=make_question(module,topic,difficulty,LowestRng())
    assert result['target_latex']==sp.latex(sp.simplify(sp.sympify(expected[index])))

@pytest.mark.parametrize('module', list(TOPICS_BY_MODULE))
def test_mixed_is_paper_bounded(module):
    seen=set()
    for seed in range(40):
        p=_generate_problem(GenerateProblemRequest(module_id=module,topic_id='mixed',seed=seed))
        assert p.syllabus_topic_id in TOPICS_BY_MODULE[module]
        seen.add(p.syllabus_topic_id)
    assert seen==set(TOPICS_BY_MODULE[module])

@pytest.mark.parametrize('kwargs', [dict(module_id='alevel_p1_pure',topic_id='3.1'),dict(module_id='all',topic_id='mixed'),dict(module_id='alevel_s2_stats',topic_id='5.1'),dict(module_id='alevel_p1_pure',topic_id='1.9'),dict(module_id='alevel_p1_pure',topic_id='x'*20),dict(module_id='alevel_p1_pure',difficulty='exam'),dict(module_id='alevel_p1_pure',topic_id='1.1',difficulty='unknown'),dict(module_id='alevel_p1_pure',topic_id='1.1',extra_key=True)])
def test_invalid_request(kwargs):
    with pytest.raises(ValidationError): GenerateProblemRequest(**kwargs)

@pytest.mark.parametrize('module',list(GENERATORS))
def test_legacy_module_still_available(module):
    result=_generate_problem(GenerateProblemRequest(module_id=module,seed=11))
    assert result.module_id==module and result.syllabus_topic_id is None
