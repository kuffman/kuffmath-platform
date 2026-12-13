from __future__ import annotations
from dataclasses import dataclass
import sympy as sp


@dataclass
class EquivalenceResult:
    is_equivalent: bool
    student_expr: sp.Basic
    target_expr: sp.Basic
    structural_note: str | None = None


def _numeric_spot_check(diff_expr: sp.Expr, symbols: list[sp.Symbol]) -> bool:
    test_values = [0.37, 1.13, -0.79, 2.41, -1.67]
    valid_checks = 0

    for idx, base_val in enumerate(test_values):
        subs_map = {
            sym: sp.Float(base_val + 0.19 * s_idx + 0.05 * idx)
            for s_idx, sym in enumerate(symbols)
        }
        try:
            evaluated = complex(diff_expr.subs(subs_map).evalf())
            if any(v != v or abs(v) == float("inf") for v in (evaluated.real, evaluated.imag)):
                continue
            valid_checks += 1
            if abs(evaluated) > 1e-7:
                return False
        except (ZeroDivisionError, ValueError, TypeError):
            continue

    return valid_checks >= 3


def _are_expressions_equal(expr_a: sp.Expr, expr_b: sp.Expr) -> bool:
    if expr_a == expr_b:
        return True

    diff = expr_a - expr_b
    if sp.expand(diff) == 0 or sp.simplify(diff) == 0 or sp.trigsimp(diff) == 0:
        return True

    free_syms = sorted(diff.free_symbols, key=lambda s: s.name)
    if not free_syms:
        try:
            return abs(complex(diff.evalf())) < 1e-9
        except (ValueError, TypeError):
            return False

    return _numeric_spot_check(diff, free_syms)


def check_equivalence(
    student_obj: sp.Basic,
    target_obj: sp.Basic,
    allow_equation_scaling: bool = True,
) -> EquivalenceResult:
    student_is_eq = isinstance(student_obj, sp.Equality)
    target_is_eq = isinstance(target_obj, sp.Equality)

    if student_is_eq != target_is_eq:
        note = (
            "Expected an algebraic expression rather than an equation with '='."
            if student_is_eq
            else "Expected a full equation containing '=', not just a single expression."
        )
        return EquivalenceResult(False, student_obj, target_obj, structural_note=note)

    if student_is_eq and target_is_eq:
        s_canon = sp.simplify(student_obj.lhs - student_obj.rhs)
        t_canon = sp.simplify(target_obj.lhs - target_obj.rhs)

        if _are_expressions_equal(s_canon, t_canon) or _are_expressions_equal(s_canon, -t_canon):
            return EquivalenceResult(True, student_obj, target_obj)

        if allow_equation_scaling and t_canon != 0:
            ratio = sp.simplify(s_canon / t_canon)
            if ratio.is_number and ratio != 0:
                return EquivalenceResult(True, student_obj, target_obj)

        return EquivalenceResult(False, student_obj, target_obj)

    assert isinstance(student_obj, sp.Expr) and isinstance(target_obj, sp.Expr)
    return EquivalenceResult(_are_expressions_equal(student_obj, target_obj), student_obj, target_obj)
