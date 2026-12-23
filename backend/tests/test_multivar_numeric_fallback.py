"""Regression tests for native opt-in multivariable numeric fallback in equivalence.py."""
from __future__ import annotations

import sympy as sp

from app.cas.equivalence import _multivar_numeric_fallback, check_equivalence


def test_multivar_numeric_fallback_direct_cases():
    x, y, a, b, c, T, p, V, n, R, E, k, A, t, C, C0 = sp.symbols(
        "x y a b c T p V n R E k A t C C0"
    )
    f_sym, g_sym = sp.Function("f"), sp.Function("g")

    cases = [
        ((x + y) ** 2, x**2 + 2 * x * y + y**2, True, "equivalent"),
        (sp.Eq(a, b + c), sp.Eq(b + c, a), True, "equivalent"),
        (sp.Eq(2 * x + 2 * y, 4), sp.Eq(x + y, 2), True, "equivalent"),
        (sp.Eq(2 * x + 2 * y, 4), sp.Eq(x + y, 2), False, "different"),
        (sp.Float("1e-9") * x, sp.Float("2e-9") * x, True, "different"),
        (
            sp.Float("1e14") * (x + y) ** 2,
            sp.Float("1e14") * (x**2 + 2 * x * y + y**2),
            True,
            "equivalent",
        ),
        (sp.Abs(x) + sp.log(y**2), x + 2 * sp.log(y), True, "different"),
        (sp.log(x**2), 2 * sp.log(x), True, "different"),
        (sp.sqrt(x**2), x, True, "different"),
        (sp.Max(x, -1) + sp.log(y**2), x + 2 * sp.log(y), True, "different"),
        (f_sym(x), g_sym(x), True, None),
        (sp.log(x - 100), sp.log(x - 100) + 1, True, None),
        (sp.Integer(1), sp.Integer(1), True, None),
        (sp.Eq(x, 1), x - 1, True, None),
        (sp.Eq(T, p * V / (n * R)), sp.Eq(T, p * V / (n * R)), True, "equivalent"),
        (
            sp.Eq(E, -R * T * sp.log(k / A)),
            sp.Eq(E, R * T * sp.log(A / k)),
            True,
            "equivalent",
        ),
        (
            sp.Eq(t, sp.log(C / C0) / k),
            sp.Eq(t, -sp.log(C / C0) / k),
            True,
            "different",
        ),
    ]
    for student, target, allow_scaling, expected in cases:
        res = _multivar_numeric_fallback(student, target, {}, allow_scaling, sp.S.Reals)
        got = None if res is None else res.status
        assert got == expected, f"fallback({student}, {target}, {allow_scaling}): got={got} want={expected}"
        if res is not None:
            assert res.structural_note and res.structural_note.startswith("numeric_fallback:")


def test_check_equivalence_opt_in_numeric_fallback():
    x, y, a, c, m, T, R, E, k, A, t, C, C0 = sp.symbols("x y a c m T R E k A t C C0")
    f_sym, g_sym = sp.Function("f"), sp.Function("g")

    # Default behavior preserves strict exact-proof contract (no numeric fallback).
    default_arrhenius = check_equivalence(
        sp.Eq(E, -R * T * sp.log(k / A)),
        sp.Eq(E, R * T * sp.log(A / k)),
    )
    assert default_arrhenius.status == "indeterminate"

    opt_in_cases = [
        (m * a + c, c + a * m, "equivalent"),
        (sp.Abs(x) + sp.log(y**2), x + 2 * sp.log(y), "different"),
        (sp.Float("1e-9") * x, sp.Float("2e-9") * x, "different"),
        (
            sp.Float("1e14") * (x + y) ** 2,
            sp.Float("1e14") * (x**2 + 2 * x * y + y**2),
            "equivalent",
        ),
        (sp.Eq(2 * x + 2 * y, 4), sp.Eq(x + y, 2), "equivalent"),
        (sp.sqrt(x**2), x, "different"),
        (sp.log(x**2), 2 * sp.log(x), "different"),
        (f_sym(x), g_sym(x), "indeterminate"),
        (sp.sin(x) ** 2 + sp.cos(x) ** 2, sp.Integer(1), "equivalent"),
        (sp.Eq(E, -R * T * sp.log(k / A)), sp.Eq(E, R * T * sp.log(A / k)), "equivalent"),
        (sp.Eq(t, sp.log(C / C0) / k), sp.Eq(t, -sp.log(C / C0) / k), "different"),
    ]
    for student, target, expected in opt_in_cases:
        res = check_equivalence(student, target, allow_numeric_fallback=True)
        assert res.status == expected, f"check_equivalence({student}, {target}): got={res.status} want={expected}"
