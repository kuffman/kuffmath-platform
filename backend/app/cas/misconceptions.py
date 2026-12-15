from __future__ import annotations
from dataclasses import dataclass
import sympy as sp

from app.cas.equivalence import _domain

# Match the existing equivalence checker's school-math constant convention.
_CONSTANTS = {sp.Symbol("e"): sp.E, sp.Symbol("pi"): sp.pi, sp.Symbol("i"): sp.I}


@dataclass
class MisconceptionDiagnosis:
    code: str
    message: str
    counterexample_latex: str | None = None


def _build_numerical_counterexample(
    student_expr: sp.Expr,
    target_expr: sp.Expr,
    domain: str = "real",
) -> str | None:
    free_syms = sorted((student_expr.free_symbols | target_expr.free_symbols) - _CONSTANTS.keys(), key=lambda s: s.name)
    # Scalar answers do not need a substitution witness. Do not expose their
    # reference value or invent assignments to mathematical constants.
    if not free_syms:
        return None
    universe = sp.S.Reals if domain == "real" else sp.S.Complexes
    for candidate in [2, 3, 1, 4]:
        subs_map = {sym: sp.Integer(candidate + i) for i, sym in enumerate(free_syms)}
        mapped = _CONSTANTS | subs_map
        try:
            # Check the original expression trees at the proposed point,
            # before cancellation can conceal undefined subexpressions.
            for expr in (student_expr, target_expr):
                _domain(expr, None, universe, mapped)
            s_val, t_val = (sp.simplify(expr.xreplace(mapped)) for expr in (student_expr, target_expr))
            valid = all(not val.free_symbols and val.is_finite is True and
                        (val.is_real is True if domain == "real" else val.is_complex is True)
                        for val in (s_val, t_val))
            if valid and sp.simplify(s_val - t_val).is_zero is False:
                assign_str = ", ".join(f"{sp.latex(k)} = {sp.latex(v)}" for k, v in subs_map.items())
                return (
                    rf"\text{{Test }} {assign_str}: \quad "
                    rf"\text{{Your step gives }} {sp.latex(s_val)}, \text{{ but true value is }} {sp.latex(t_val)}."
                )
        except Exception:
            # Optional diagnostic only: never invent a counterexample when
            # the point or inequality could not be certified.
            continue
    return None


def classify_misconception(
    student_obj: sp.Basic,
    target_obj: sp.Basic,
    previous_obj: sp.Basic | None = None,
    topic_tag: str | None = None,
    domain: str = "real",
) -> MisconceptionDiagnosis | None:
    if not (isinstance(student_obj, sp.Expr) and isinstance(target_obj, sp.Expr)):
        return None

    counterexample = _build_numerical_counterexample(student_obj, target_obj, domain)
    student_obj = student_obj.xreplace(_CONSTANTS)
    target_obj = target_obj.xreplace(_CONSTANTS)
    if previous_obj is not None:
        previous_obj = previous_obj.xreplace(_CONSTANTS)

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
