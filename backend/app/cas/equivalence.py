"""Exact grading for supported expressions and equations, with original domains."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

import sympy as sp


@dataclass
class EquivalenceResult:
    is_equivalent: bool
    student_expr: sp.Basic
    target_expr: sp.Basic
    structural_note: str | None = None
    status: Literal["equivalent", "different", "indeterminate", "undefined"] = "different"


class Unsupported(Exception):
    """No exact domain or equality certificate is available."""


class Undefined(Exception):
    """An operand has no defined values in the selected domain."""


def _zero_set(expr, symbol, universe):
    if not expr.free_symbols:
        if expr.is_zero is None:
            raise Unsupported
        return universe if expr.is_zero else sp.S.EmptySet
    if symbol is None:
        raise Unsupported
    roots = sp.solveset(expr, symbol, domain=universe)
    if roots.has(sp.ConditionSet, sp.Float):
        raise Unsupported
    return roots


def _domain_nodes(original, universe):
    # Preserve the established real-result compatibility rule for explicit
    # even integer powers of the imaginary unit (e.g. i^2 = -1). This is
    # exact constant arithmetic, not permission to evaluate negative real
    # radicals/logarithms or silently admit complex-valued functions.
    if (universe == sp.S.Reals and original.is_Pow
            and original.base in (sp.I, sp.Symbol("i"))
            and original.exp.is_Integer and original.exp.is_even):
        yield original
        return
    for arg in original.args:
        yield from _domain_nodes(arg, universe)
    yield original


def _domain(original, symbol, universe, substitutions):
    """Collect constraints from every original node before cancelling any factors."""
    domain = universe
    for node in _domain_nodes(original, universe):
        if isinstance(node, sp.Float):
            raise Unsupported
        if node in (sp.zoo, sp.oo, -sp.oo, sp.nan):
            raise Undefined
        # Constants (including the parser's i) must be real in real mode.
        if universe == sp.S.Reals and not isinstance(node, sp.Equality):
            mapped = node.xreplace(substitutions)
            if mapped.is_real is False and not mapped.free_symbols:
                raise Undefined
        if isinstance(node, (sp.Number, sp.NumberSymbol, sp.Symbol, sp.Equality,
                             sp.Add, sp.Mul)) or node == sp.I:
            continue
        if node.func in (sp.sin, sp.cos, sp.exp, sp.Abs):
            continue
        if node.func == sp.tan:
            domain -= _zero_set(sp.cos(node.args[0].xreplace(substitutions)), symbol, universe)
            continue
        if node.func == sp.log:
            if len(node.args) > 1 and node.args[1] != sp.E:
                raise Unsupported
            base = node.args[0].xreplace(substitutions)
            positive = True
        elif node.is_Pow:
            base = node.base.xreplace(substitutions)
            power = sp.simplify(node.exp.xreplace(substitutions))
            if not power.is_Rational:
                if base.is_positive is True:
                    continue
                raise Unsupported
            if power <= 0:
                domain -= _zero_set(base, symbol, universe)
            if power.is_integer:
                continue
            # Real radicals are restricted to the real principal branch.
            if power.q % 2 and universe == sp.S.Reals and base.is_nonnegative is not True:
                raise Unsupported
            positive = False
        else:
            raise Unsupported

        if universe == sp.S.Complexes:
            if positive:
                domain -= _zero_set(base, symbol, universe)
            continue
        if base.is_real is not True:
            raise Unsupported
        condition = base > 0 if positive else base >= 0
        if condition == sp.S.false:
            raise Undefined
        if condition != sp.S.true:
            if symbol is None:
                raise Unsupported
            domain &= sp.solve_univariate_inequality(condition, symbol, relational=False)

    if universe == sp.S.Reals:
        for side in (original.lhs, original.rhs) if isinstance(original, sp.Equality) else (original,):
            if side.xreplace(substitutions).is_real is False:
                raise Undefined
    if domain.is_empty:
        raise Undefined
    if domain.is_empty is None:
        raise Unsupported
    return domain


def _same_set(left, right):
    if left == right:
        return True
    delta = left.symmetric_difference(right)
    if delta.is_empty is None:
        raise Unsupported
    return delta.is_empty


def _identity(left, right, symbols, domain):
    difference = sp.simplify(left - right)
    if difference == 0:
        return True
    if difference.has(sp.nan, sp.zoo, sp.oo, -sp.oo, sp.Float):
        raise Unsupported
    if difference.is_zero is False:
        return False
    # Exact substitutions can disprove equality. Agreement never proves it.
    for n in (0, 1, -1, 2, -2, 3):
        if domain.contains(n) != sp.S.true:
            continue
        value = difference.subs({s: n + i for i, s in enumerate(symbols)})
        if value.is_finite is True and value.is_zero is False:
            return False
    if symbols and difference.is_polynomial(*symbols) and domain.is_finite_set is False:
        poly = sp.Poly(difference, *symbols)
        if any(c.is_zero is False for c in poly.coeffs()):
            return False
    raise Unsupported


def check_equivalence(
    student_obj: sp.Basic,
    target_obj: sp.Basic,
    allow_equation_scaling: bool = True,
    domain: Literal["real", "complex"] = "real",
) -> EquivalenceResult:
    def result(status, note=None):
        return EquivalenceResult(status == "equivalent", student_obj, target_obj, note, status)

    if not all(isinstance(x, (sp.Expr, sp.Equality)) for x in (student_obj, target_obj)):
        return result("indeterminate", "Only expressions and single equations can be graded.")
    equation = isinstance(student_obj, sp.Equality)
    universe = sp.S.Reals if domain == "real" else sp.S.Complexes
    original = sorted(student_obj.free_symbols | target_obj.free_symbols, key=sp.default_sort_key)
    constants = {sp.Symbol("pi"): sp.pi, sp.Symbol("i"): sp.I, sp.Symbol("e"): sp.E}
    variables = [s for s in original if s not in constants]
    symbols = [sp.Symbol(s.name, **{domain: True}) for s in variables]
    replace = constants | dict(zip(variables, symbols))
    symbol = symbols[0] if len(symbols) == 1 else None
    try:
        sd, td = (_domain(obj, symbol, universe, replace) for obj in (student_obj, target_obj))
        # Resolve undefined/unsupported operands before assessing presentation.
        if equation != isinstance(target_obj, sp.Equality):
            return result("different", "Match the requested answer form (equation or expression).")
        if not equation:
            if not _same_set(sd, td):
                return result("different", "The expressions have different domains of definition.")
            same = _identity(student_obj.xreplace(replace), target_obj.xreplace(replace), symbols, sd)
        else:
            def residual(eq):
                return sp.simplify(eq.lhs.xreplace(replace) - eq.rhs.xreplace(replace))

            a, b = residual(student_obj), residual(target_obj)
            if sd == td and (a == b or a == -b):
                same = True
            elif not allow_equation_scaling:
                same = False
            elif len(symbols) <= 1:
                same = _same_set(sd & _zero_set(a, symbol, universe),
                                 td & _zero_set(b, symbol, universe))
            else:
                # A nonzero constant multiple preserves the zero locus, including
                # multivariate equations for which we cannot enumerate roots.
                ratio = sp.cancel(a / b)
                if not (sd == td and ratio.is_number and ratio.is_finite is True
                        and ratio.is_zero is False and sp.simplify(a - ratio * b) == 0):
                    raise Unsupported
                same = True
            if not same:
                return result("different", "The equations do not have the same allowed solutions.")
        return result("equivalent" if same else "different")
    except Undefined:
        return result("undefined", "An expression is undefined throughout the selected domain.")
    except (Unsupported, NotImplementedError, ValueError, TypeError, ArithmeticError, sp.PolynomialError):
        return result("indeterminate", "Exact equivalence could not be established in this domain.")
