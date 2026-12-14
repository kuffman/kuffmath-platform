from __future__ import annotations

from app.api.v1.verify import (
    MarkSchemeCriterion,
    VerifyStepsRequest,
    _evaluate_steps_sync,
)


def _sample_scheme() -> list[MarkSchemeCriterion]:
    return [
        MarkSchemeCriterion(
            step_index=1,
            mark_code="M1",
            marks=2,
            criterion="Differentiate f(x) = x^3 - 2x^2 + 5 to obtain f'(x).",
            working_latex="3x^2 - 4x",
        ),
        MarkSchemeCriterion(
            step_index=2,
            mark_code="A1",
            marks=1,
            criterion="Evaluate f'(2) = 12 - 8 = 4.",
            working_latex="4",
        ),
    ]


def test_partial_credit_awards_method_marks_when_final_answer_slips() -> None:
    req = VerifyStepsRequest(
        working_steps=["3x^2 - 4x"],
        final_latex="6",
        target_latex="4",
        mark_scheme=_sample_scheme(),
        domain="real",
        topic_tag="differentiation",
    )
    res = _evaluate_steps_sync(req)
    assert res.earned_marks == 2
    assert res.total_marks == 3
    assert res.final_verification.is_equivalent is False
    assert res.step_results[0].awarded is True
    assert res.step_results[0].mark_code == "M1"
    assert res.step_results[1].awarded is False
    assert "Partial credit (2/3 marks)" in res.summary_message


def test_correct_final_without_work_earns_accuracy_marks_only() -> None:
    req = VerifyStepsRequest(
        working_steps=[],
        final_latex="2^2",
        target_latex="4",
        mark_scheme=_sample_scheme(),
        domain="real",
        topic_tag="differentiation",
    )
    res = _evaluate_steps_sync(req)
    assert res.earned_marks == 1
    assert res.total_marks == 3
    assert res.score_ratio == 0.3333
    assert res.final_verification.is_equivalent is True
    assert not res.step_results[0].awarded
    assert res.step_results[1].awarded


def test_full_marks_require_matching_work_and_correct_final() -> None:
    req = VerifyStepsRequest(
        working_steps=["3x^2 - 4x"],
        final_latex="2^2",
        target_latex="4",
        mark_scheme=_sample_scheme(),
        domain="real",
        topic_tag="differentiation",
    )
    res = _evaluate_steps_sync(req)
    assert res.earned_marks == 3
    assert res.total_marks == 3
    assert res.score_ratio == 1.0
    assert res.final_verification.is_equivalent is True
    assert all(step.awarded for step in res.step_results)


def test_zero_marks_when_working_and_final_are_incorrect() -> None:
    req = VerifyStepsRequest(
        working_steps=["x^2 - 2x"],
        final_latex="0",
        target_latex="4",
        mark_scheme=_sample_scheme(),
        domain="real",
        topic_tag="differentiation",
    )
    res = _evaluate_steps_sync(req)
    assert res.earned_marks == 0
    assert res.total_marks == 3
    assert res.score_ratio == 0.0
    assert not any(step.awarded for step in res.step_results)
