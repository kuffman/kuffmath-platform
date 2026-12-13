from __future__ import annotations
from dataclasses import dataclass
import sympy as sp


@dataclass
class MisconceptionDiagnosis:
    code: str
    message: str
    counterexample_latex: str | None = None


def _build_numerical_counterexample(
    student_expr: sp.Expr,
    target_expr: sp.Expr,
) -> str | None:
    free_syms = sorted((student_expr.free_symbols | target_expr.free_symbols), key=lambda s: s.name)
    if not free_syms:
        return None

    for candidate in [2, 3, 1, 4]:
        subs_map = {sym: sp.Integer(candidate + i) for i, sym in enumerate(free_syms)}
        try:
            s_val = sp.simplify(student_expr.subs(subs_map))
            t_val = sp.simplify(target_expr.subs(subs_map))
            if s_val.is_finite and t_val.is_finite and s_val != t_val:
                assign_str = ", ".join(f"{sp.latex(k)} = {sp.latex(v)}" for k, v in subs_map.items())
                return (
                    rf"\text{{Test }} {assign_str}: \quad "
                    rf"\text{{Your step gives }} {sp.latex(s_val)}, \text{{ but true value is }} {sp.latex(t_val)}."
                )
        except Exception:
            continue
    return None


def classify_misconception(
    student_obj: sp.Basic,
    target_obj: sp.Basic,
    previous_obj: sp.Basic | None = None,
    topic_tag: str | None = None,
) -> MisconceptionDiagnosis | None:
    if not (isinstance(student_obj, sp.Expr) and isinstance(target_obj, sp.Expr)):
        return None

    counterexample = _build_numerical_counterexample(student_obj, target_obj)

    if target_obj != 0 and student_obj != 0:
        ratio = sp.simplify(target_obj / student_obj)
        if ratio.is_number and ratio not in (0, 1):
            if ratio == -1:
                return MisconceptionDiagnosis(
                    code="GLOBAL_SIGN_ERROR",
                    message="Your expression has the exact opposite sign. Check for a dropped negative sign.",
                    counterexample_latex=counterexample,
                )
            if topic_tag and "diff" in topic_tag.lower():
                return MisconceptionDiagnosis(
                    code="DROPPED_CHAIN_RULE_FACTOR",
                    message=(
                        f"Your derivative is off by a constant factor of {sp.latex(ratio)}. "
                        "Remember to apply the Chain Rule and multiply by the derivative of the inner function."
                    ),
                    counterexample_latex=counterexample,
                )
            return MisconceptionDiagnosis(
                code="CONSTANT_FACTOR_MISMATCH",
                message=f"Your expression differs from the target by a constant factor of {sp.latex(ratio)}.",
                counterexample_latex=counterexample,
            )

    if previous_obj is not None and isinstance(previous_obj, sp.Pow) and previous_obj.exp == 2:
        base = previous_obj.base
        if isinstance(base, sp.Add) and len(base.args) == 2:
            a, b = base.args
            if sp.simplify(student_obj - (a**2 + b**2)) == 0:
                return MisconceptionDiagnosis(
                    code="FRESHMANS_DREAM_SQUARE",
                    message="When squaring a binomial (a + b)², remember the middle cross-term: (a + b)² = a² + 2ab + b².",
                    counterexample_latex=counterexample,
                )

    if previous_obj is not None and isinstance(previous_obj, sp.Pow) and previous_obj.exp == sp.Rational(1, 2):
        radicand = previous_obj.base
        if isinstance(radicand, sp.Add) and len(radicand.args) == 2:
            u, v = radicand.args
            if sp.simplify(student_obj - (sp.sqrt(u) + sp.sqrt(v))) == 0:
                return MisconceptionDiagnosis(
                    code="INVALID_RADICAL_DISTRIBUTION",
                    message="Square roots do not distribute over addition: √(u + v) ≠ √u + √v.",
                    counterexample_latex=counterexample,
                )

    if counterexample:
        return MisconceptionDiagnosis(
            code="ALGEBRAIC_MISMATCH",
            message="This step is not algebraically equivalent to the expected expression.",
            counterexample_latex=counterexample,
        )

    return None
