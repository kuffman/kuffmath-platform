from __future__ import annotations

from typing import Literal

import sympy as sp
from fastapi import Request
from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.cas.equivalence import check_equivalence
from app.cas.misconceptions import classify_misconception
from app.cas.parser import MathParseError, safe_parse_latex

# Load and check the ANTLR grammar at application import. Lazy import of
# SymPy's parser and scientific libraries otherwise consumes the first
# learner's verification deadline, even for simple expressions.
if safe_parse_latex("x") != sp.Symbol("x"):
    raise RuntimeError("LaTeX parser failed its startup check")

router = APIRouter(prefix="/verify", tags=["Symbolic Verification"])



class VerifyStepRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    student_latex: str = Field(..., min_length=1, max_length=500, description="Student submitted LaTeX expression or equation")
    target_latex: str = Field(..., min_length=1, max_length=500, description="Expected reference LaTeX expression or equation")
    previous_step_latex: str | None = Field(default=None, max_length=500)
    domain: Literal["real", "complex"] = "real"
    topic_tag: str | None = Field(default=None, max_length=64)
    require_constant_of_integration: bool = Field(default=False)
    allow_numeric_fallback: bool = Field(default=False)
    check_mode: Literal["final", "intermediate"] = Field(
        default="final",
        description="In 'intermediate' mode, checks equivalence against previous_step_latex.",
    )


class VerifyStepResponse(BaseModel):
    is_equivalent: bool
    feedback_type: Literal["correct", "misconception", "incorrect", "syntax_error", "indeterminate", "undefined"]
    message: str
    normalized_student_latex: str | None = None
    normalized_target_latex: str | None = None
    misconception_code: str | None = None
    counterexample_latex: str | None = None


def _integration_family(expr, domain):
    """Recognize explicit additive affine C terms without cancelling domain nodes.

    A missing C is distinct from an unsupported/non-arbitrary C expression.
    The family must use C (or c), not a variable-dependent coefficient.
    """
    if not isinstance(expr, sp.Expr):
        return expr, False, False
    symbols = {s for s in expr.free_symbols if s.name in ("C", "c")}
    if not symbols:
        return expr, False, True
    if len(symbols) != 1:
        return expr, False, False
    c = next(iter(symbols))
    def flatten(node):
        if isinstance(node, sp.Add):
            for arg in node.args:
                yield from flatten(arg)
        else:
            yield node
    coeffs, base = [], []
    for term in flatten(expr):
        if c not in term.free_symbols:
            base.append(term)
            continue
        if term == c:
            coeffs.append(sp.S.One)
        elif isinstance(term, sp.Mul) and term.args.count(c) == 1:
            factors = [a for a in term.args if a != c]
            # Restrict coefficients to exact nonzero rational scalars.
            if not all(a.is_Rational and a.is_finite for a in factors):
                return expr, False, False
            coeffs.append(sp.Mul(*factors))
        else:
            return expr, False, False
    if sp.Add(*coeffs).is_zero is not False:
        return expr, False, False
    return sp.Add(*base, evaluate=False) if base else sp.S.Zero, True, True


def _compare_families(student, target, domain):
    a, has_const, valid_a = _integration_family(student, domain)
    b, _, valid_b = _integration_family(target, domain)
    if not (valid_a and valid_b):
        return None, has_const
    result = check_equivalence(a, b, domain=domain)
    if result.is_equivalent or result.status in ("undefined", "indeterminate"):
        return result, has_const
    # Only an exact finite constant offset may be absorbed into arbitrary C.
    constants = {sp.Symbol("pi"): sp.pi, sp.Symbol("e"): sp.E, sp.Symbol("i"): sp.I}
    offset = sp.simplify(a.xreplace(constants) - b.xreplace(constants))
    if (not offset.free_symbols and offset.is_finite is True
            and (offset.is_real is True if domain == "real" else offset.is_complex is True)):
        shifted = sp.Add(b, offset, evaluate=False)
        return check_equivalence(a, shifted, domain=domain), has_const
    return result, has_const


def _has_isolated_variable(student_eq: sp.Equality, target_eq: sp.Equality) -> bool:
    """When target is 'x = k', ensure student isolated the same variable on one side."""
    if isinstance(target_eq.lhs, sp.Symbol) and target_eq.lhs not in target_eq.rhs.free_symbols:
        target_var = target_eq.lhs
        lhs_isolated = student_eq.lhs == target_var and target_var not in student_eq.rhs.free_symbols
        rhs_isolated = student_eq.rhs == target_var and target_var not in student_eq.lhs.free_symbols
        return lhs_isolated or rhs_isolated
    return True


def _evaluate_step_sync(payload: VerifyStepRequest) -> VerifyStepResponse:
    if payload.check_mode == "intermediate" and not payload.previous_step_latex:
        return VerifyStepResponse(is_equivalent=False, feedback_type="indeterminate",
                                  message="An intermediate check requires the preceding line.")
    student_raw = payload.student_latex
    reference_raw = (
        payload.previous_step_latex
        if (payload.check_mode == "intermediate" and payload.previous_step_latex)
        else payload.target_latex
    )
    has_const = True

    try:
        student_obj = safe_parse_latex(student_raw)
        reference_obj = safe_parse_latex(reference_raw)
    except MathParseError:
        return VerifyStepResponse(is_equivalent=False, feedback_type="syntax_error", message="Check the mathematical syntax.")

    # Optional diagnostic context can contain display-only LaTeX. A final
    # answer is graded against its target even if that context cannot parse.
    try:
        prev_obj = safe_parse_latex(payload.previous_step_latex) if payload.previous_step_latex else None
    except MathParseError:
        prev_obj = None

    if payload.require_constant_of_integration and payload.check_mode == "final":
        eq_result, has_const = _compare_families(student_obj, reference_obj, payload.domain)
        if eq_result is None:
            return VerifyStepResponse(is_equivalent=False, feedback_type="indeterminate",
                message="Use an explicit arbitrary additive constant C; this family could not be verified.")
    else:
        eq_result = check_equivalence(
            student_obj,
            reference_obj,
            domain=payload.domain,
            allow_numeric_fallback=payload.allow_numeric_fallback,
        )
    norm_student = sp.latex(student_obj)
    norm_ref = sp.latex(reference_obj)

    if eq_result.status in ("indeterminate", "undefined"):
        return VerifyStepResponse(
            is_equivalent=False, feedback_type=eq_result.status,
            message=eq_result.structural_note or "Unable to grade.",
            normalized_student_latex=norm_student, normalized_target_latex=norm_ref,
        )

    if eq_result.is_equivalent:
        if payload.check_mode == "intermediate":
            return VerifyStepResponse(
                is_equivalent=True,
                feedback_type="correct",
                message="Valid intermediate step! Mathematically equivalent to the preceding line.",
                normalized_student_latex=norm_student,
                normalized_target_latex=norm_ref,
            )

        if (
            isinstance(student_obj, sp.Equality)
            and isinstance(reference_obj, sp.Equality)
            and not _has_isolated_variable(student_obj, reference_obj)
        ):
            return VerifyStepResponse(
                is_equivalent=False,
                feedback_type="misconception",
                message=(
                    f"Your equation is valid, but isolate {sp.latex(reference_obj.lhs)} "
                    "completely for your final answer (or record this as an Intermediate Step)."
                ),
                normalized_student_latex=norm_student,
                normalized_target_latex=norm_ref,
                misconception_code="VARIABLE_NOT_ISOLATED",
            )

        if payload.require_constant_of_integration and not has_const:
            return VerifyStepResponse(
                is_equivalent=False,
                feedback_type="misconception",
                message="Your antiderivative is right, but remember to include the constant of integration (+ C).",
                normalized_student_latex=norm_student,
                normalized_target_latex=norm_ref,
                misconception_code="MISSING_CONSTANT_OF_INTEGRATION",
            )

        return VerifyStepResponse(
            is_equivalent=True,
            feedback_type="correct",
            message="Solved! Your final answer is mathematically verified.",
            normalized_student_latex=norm_student,
            normalized_target_latex=norm_ref,
        )

    if eq_result.structural_note:
        return VerifyStepResponse(
            is_equivalent=False,
            feedback_type="incorrect",
            message=eq_result.structural_note,
            normalized_student_latex=norm_student,
            normalized_target_latex=norm_ref,
        )

    diagnosis = classify_misconception(
        student_obj=student_obj,
        target_obj=reference_obj,
        previous_obj=prev_obj,
        topic_tag=payload.topic_tag,
        domain=payload.domain,
    )

    if diagnosis:
        return VerifyStepResponse(
            is_equivalent=False,
            feedback_type="misconception",
            message=diagnosis.message,
            normalized_student_latex=norm_student,
            normalized_target_latex=norm_ref,
            misconception_code=diagnosis.code,
            counterexample_latex=diagnosis.counterexample_latex,
        )

    return VerifyStepResponse(
        is_equivalent=False,
        feedback_type="incorrect",
        message="Not quite equivalent. Double-check your algebraic simplification and signs.",
        normalized_student_latex=norm_student,
        normalized_target_latex=norm_ref,
    )


@router.post("", response_model=VerifyStepResponse)
async def verify_step(payload: VerifyStepRequest, request: Request) -> VerifyStepResponse:
    return await request.app.state.workers.run("verify", payload, request)


class MarkSchemeCriterion(BaseModel, extra="forbid", allow_inf_nan=False):
    step_index: int = Field(..., ge=1, le=20)
    mark_code: str = Field(..., min_length=1, max_length=16)
    marks: int = Field(..., ge=0, le=20)
    criterion: str = Field(..., min_length=1, max_length=400)
    working_latex: str = Field(default="", max_length=500)


class VerifyStepsRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    working_steps: list[str] = Field(default_factory=list, max_length=12)
    final_latex: str = Field(default="", max_length=500)
    target_latex: str = Field(..., min_length=1, max_length=500)
    mark_scheme: list[MarkSchemeCriterion] = Field(default_factory=list, max_length=12)
    domain: Literal["real", "complex"] = "real"
    topic_tag: str | None = Field(default=None, max_length=64)
    require_constant_of_integration: bool = Field(default=False)


class StepAwardResult(BaseModel):
    step_index: int
    mark_code: str
    marks_possible: int
    marks_awarded: int
    awarded: bool
    matched_latex: str | None = None
    reason: str


class VerifyStepsResponse(BaseModel):
    earned_marks: int
    total_marks: int
    score_ratio: float
    final_verification: VerifyStepResponse
    step_results: list[StepAwardResult]
    summary_message: str


def _evaluate_steps_sync(payload: VerifyStepsRequest) -> VerifyStepsResponse:
    final_clean = payload.final_latex.strip()
    if not final_clean:
        final_verification = VerifyStepResponse(
            is_equivalent=False,
            feedback_type="incorrect",
            message="No final answer submitted.",
        )
    else:
        final_verification = _evaluate_step_sync(
            VerifyStepRequest(
                student_latex=final_clean,
                target_latex=payload.target_latex,
                domain=payload.domain,
                topic_tag=payload.topic_tag,
                require_constant_of_integration=payload.require_constant_of_integration,
                check_mode="final",
            )
        )

    candidates: list[str] = []
    for raw_step in payload.working_steps:
        cleaned = raw_step.strip()
        if cleaned and len(cleaned) <= 500 and cleaned not in candidates:
            candidates.append(cleaned)

    if not payload.mark_scheme:
        total_marks = 1
        earned_marks = 1 if final_verification.is_equivalent else 0
        ratio = 1.0 if final_verification.is_equivalent else 0.0
        summary = (
            "Full marks (1/1): final answer verified."
            if final_verification.is_equivalent
            else f"0/1 marks: {final_verification.message}"
        )
        return VerifyStepsResponse(
            earned_marks=earned_marks,
            total_marks=total_marks,
            score_ratio=ratio,
            final_verification=final_verification,
            step_results=[],
            summary_message=summary,
        )

    step_results: list[StepAwardResult] = []
    num_steps = len(payload.mark_scheme)

    used_method_lines: set[str] = set()
    for idx, step in enumerate(payload.mark_scheme):
        is_last_step = idx == num_steps - 1
        ref_latex = step.working_latex.strip()

        code = step.mark_code.strip().upper()
        matched_candidate: str | None = None
        # Method marks require an explicit working line, not merely a final answer.
        # Accuracy marks are indicative and require their own reference match.
        # No inference of Cambridge dependency rules or follow-through credit.
        pool = []
        if code.startswith("M"):
            pool = [line for line in candidates if line not in used_method_lines]
        elif code.startswith("B"):
            pool = candidates + ([final_clean] if final_verification.is_equivalent else [])
        elif code.startswith("A"):
            pool = ([final_clean] if final_verification.is_equivalent else []) if is_last_step else candidates
        for cand in pool if ref_latex else []:
            step_check = _evaluate_step_sync(
                VerifyStepRequest(student_latex=cand, target_latex=ref_latex,
                    domain=payload.domain, topic_tag=payload.topic_tag,
                    require_constant_of_integration=(payload.require_constant_of_integration and is_last_step and code.startswith("A")),
                    check_mode="final")
            )
            if step_check.is_equivalent:
                matched_candidate = cand
                break

        if matched_candidate is not None:
            if code.startswith("M"):
                used_method_lines.add(matched_candidate)
            step_results.append(
                StepAwardResult(
                    step_index=step.step_index,
                    mark_code=step.mark_code,
                    marks_possible=step.marks,
                    marks_awarded=step.marks,
                    awarded=True,
                    matched_latex=matched_candidate,
                    reason=f"Matched {step.mark_code} criterion in working.",
                )
            )
        else:
            step_results.append(
                StepAwardResult(
                    step_index=step.step_index,
                    mark_code=step.mark_code,
                    marks_possible=step.marks,
                    marks_awarded=0,
                    awarded=False,
                    matched_latex=None,
                    reason=f"Criterion for {step.mark_code} not matched.",
                )
            )

    total_marks = sum(s.marks for s in payload.mark_scheme)
    earned_marks = sum(r.marks_awarded for r in step_results)
    score_ratio = round(earned_marks / total_marks, 4) if total_marks > 0 else 0.0

    if total_marks > 0 and earned_marks == total_marks:
        summary_message = (
            f"Matched all listed reference criteria ({earned_marks}/{total_marks}); indicative only."
        )
    elif earned_marks > 0:
        awarded_codes = ", ".join(r.mark_code for r in step_results if r.awarded)
        summary_message = (
            f"Partial credit ({earned_marks}/{total_marks} marks): earned {awarded_codes}; "
            f"indicative reference matching, not official method marking."
        )
    else:
        summary_message = f"0/{total_marks} marks: {final_verification.message}"

    return VerifyStepsResponse(
        earned_marks=earned_marks,
        total_marks=total_marks,
        score_ratio=score_ratio,
        final_verification=final_verification,
        step_results=step_results,
        summary_message=summary_message,
    )


@router.post("/steps", response_model=VerifyStepsResponse)
async def verify_steps(payload: VerifyStepsRequest, request: Request) -> VerifyStepsResponse:
    return await request.app.state.workers.run("verify_steps", payload, request)
