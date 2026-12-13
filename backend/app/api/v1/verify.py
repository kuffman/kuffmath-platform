from __future__ import annotations

import re
import asyncio
import multiprocessing as mp
import os
import signal
import threading
from concurrent.futures import ProcessPoolExecutor
from concurrent.futures import TimeoutError as FuturesTimeoutError
from typing import Literal

import sympy as sp
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.cas.equivalence import check_equivalence
from app.cas.misconceptions import classify_misconception
from app.cas.parser import MathParseError, safe_parse_latex
from app.core.config import settings

# Load and check the ANTLR grammar at application import. Lazy import of
# SymPy's parser and scientific libraries otherwise consumes the first
# learner's verification deadline, even for simple expressions.
if safe_parse_latex("x") != sp.Symbol("x"):
    raise RuntimeError("LaTeX parser failed its startup check")

router = APIRouter(prefix="/verify", tags=["Symbolic Verification"])
_mp_ctx = mp.get_context("spawn")
_pool_lock = threading.Lock()
_executor: ProcessPoolExecutor | None = None


def _warmup_worker() -> bool:
    return True


def _spawn_warm_pool() -> ProcessPoolExecutor:
    pool = ProcessPoolExecutor(max_workers=2, mp_context=_mp_ctx)
    pool.submit(_warmup_worker)
    return pool


def _get_executor() -> ProcessPoolExecutor:
    global _executor
    with _pool_lock:
        if _executor is None or getattr(_executor, "_broken", False):
            _executor = _spawn_warm_pool()
        return _executor


def _kill_and_reset_executor(pool: ProcessPoolExecutor) -> None:
    global _executor
    with _pool_lock:
        if _executor is pool:
            _executor = _spawn_warm_pool()
    procs = getattr(pool, "_processes", None) or {}
    for proc in list(procs.values()):
        try:
            if proc.is_alive() and proc.pid:
                os.kill(proc.pid, signal.SIGKILL)
        except Exception:
            pass
    try:
        pool.shutdown(wait=False, cancel_futures=True)
    except Exception:
        pass


class VerifyStepRequest(BaseModel):
    student_latex: str = Field(..., description="Student submitted LaTeX expression or equation")
    target_latex: str = Field(..., description="Expected reference LaTeX expression or equation")
    previous_step_latex: str | None = Field(default=None)
    domain: Literal["real", "complex"] = "real"
    topic_tag: str | None = Field(default=None)
    require_constant_of_integration: bool = Field(default=False)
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


def _strip_integration_constant(latex_str: str) -> tuple[str, bool]:
    pattern = r"\+\s*[Cc]\s*$"
    has_constant = bool(re.search(pattern, latex_str.strip()))
    cleaned = re.sub(pattern, "", latex_str.strip()).strip()
    return cleaned, has_constant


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

    if payload.require_constant_of_integration and payload.check_mode == "final":
        student_raw, has_const = _strip_integration_constant(student_raw)
        reference_raw, _ = _strip_integration_constant(reference_raw)

    try:
        student_obj = safe_parse_latex(student_raw)
        reference_obj = safe_parse_latex(reference_raw)
    except MathParseError as exc:
        return VerifyStepResponse(is_equivalent=False, feedback_type="syntax_error", message=str(exc))

    # Optional diagnostic context can contain display-only LaTeX. A final
    # answer is graded against its target even if that context cannot parse.
    try:
        prev_obj = safe_parse_latex(payload.previous_step_latex) if payload.previous_step_latex else None
    except MathParseError:
        prev_obj = None

    eq_result = check_equivalence(student_obj, reference_obj, domain=payload.domain)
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
async def verify_step(payload: VerifyStepRequest) -> VerifyStepResponse:
    loop = asyncio.get_running_loop()
    pool = _get_executor()
    try:
        return await asyncio.wait_for(
            loop.run_in_executor(pool, _evaluate_step_sync, payload),
            timeout=settings.CAS_TIMEOUT_SECONDS,
        )
    except (asyncio.TimeoutError, FuturesTimeoutError) as exc:
        _kill_and_reset_executor(pool)
        raise HTTPException(
            status_code=408,
            detail="Symbolic verification timed out. Try simplifying your expression into smaller steps.",
        ) from exc
