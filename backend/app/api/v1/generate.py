from __future__ import annotations
from contextvars import ContextVar
import random as _stdlib_random

_request_rng: ContextVar[_stdlib_random.Random | None] = ContextVar("_request_rng", default=None)


class _ContextScopedRandom:
    def _rng(self) -> _stdlib_random.Random:
        scoped = _request_rng.get()
        return scoped if scoped is not None else _stdlib_random._inst

    def seed(self, a=None, version: int = 2) -> None:
        _request_rng.set(_stdlib_random.Random(a))

    def __getattr__(self, name: str):
        return getattr(self._rng(), name)


random = _ContextScopedRandom()
from typing import Literal
from fastapi import Request, APIRouter
from pydantic import BaseModel, Field
import sympy as sp

router = APIRouter(prefix="/generate", tags=["Problem Generator"])

ModuleId = Literal[
    "all",
    "module_1_indices_surds",
    "module_2_functions_algebra",
    "module_3_coordinate_geometry",
    "module_4_trigonometry",
    "module_5_vectors_matrices",
    "module_6_complex_binomial",
    "module_7_differential_calculus",
    "module_8_integral_calculus",
    "uni_linalg_matrices",
    "uni_multivar_calc",
    "uni_ode_systems", "uni_fourier_pde", "uni_complex_analysis",
]


class GenerateProblemRequest(BaseModel, extra="forbid"):
    module_id: ModuleId = Field(default="all")
    difficulty: Literal["foundation", "standard", "challenge"] = Field(default="standard")
    seed: int | None = Field(default=None, description="Optional deterministic RNG seed")


class GeneratedProblemResponse(BaseModel):
    problem_id: str
    module_id: str
    module_label: str
    title: str
    prompt_text: str
    prompt_latex: str
    initial_work_latex: str
    target_latex: str
    topic_tag: str
    require_constant_of_integration: bool = False
    hint_latex: str


def _gen_module_1() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["rationalize_simple", "surd_combine", "exp_equation"])

    if variant == "rationalize_simple":
        num = random.choice([2, 3, 4, 5, 6, 8, 10])
        rad = random.choice([2, 3, 5, 6, 7])
        expr = sp.Rational(num, 1) / sp.sqrt(rad)
        simplified = sp.simplify(expr)
        return GeneratedProblemResponse(
            problem_id=f"m1-surd-{random.randint(1000, 9999)}",
            module_id="module_1_indices_surds",
            module_label="Module 1 • Indices & Surds",
            title="Rationalize the Surd Denominator",
            prompt_text="Express the fraction in simplest form with a rational denominator:",
            prompt_latex=rf"\frac{{{num}}}{{\sqrt{{{rad}}}}}",
            initial_work_latex=rf"\frac{{{num}}}{{\sqrt{{{rad}}}}}",
            target_latex=sp.latex(simplified),
            topic_tag="algebra",
            hint_latex=rf"\text{{Multiply numerator and denominator by }} \sqrt{{{rad}}}.",
        )

    if variant == "surd_combine":
        prime = random.choice([2, 3, 5])
        k1, k2 = random.sample([2, 3, 4, 5], 2)
        op = random.choice([1, -1])
        a, b = (k1**2) * prime, (k2**2) * prime
        sign_str = "+" if op == 1 else "-"
        target_expr = (k1 + op * k2) * sp.sqrt(prime)
        return GeneratedProblemResponse(
            problem_id=f"m1-comb-{random.randint(1000, 9999)}",
            module_id="module_1_indices_surds",
            module_label="Module 1 • Indices & Surds",
            title="Simplify Radical Expressions",
            prompt_text="Simplify into a single surd term:",
            prompt_latex=rf"\sqrt{{{a}}} {sign_str} \sqrt{{{b}}}",
            initial_work_latex=rf"\sqrt{{{a}}} {sign_str} \sqrt{{{b}}}",
            target_latex=sp.latex(target_expr),
            topic_tag="algebra",
            hint_latex=rf"\text{{Factor out the largest perfect square dividing }} {a} \text{{ and }} {b}.",
        )

    base = random.choice([2, 3, 5])
    sol = random.choice([-2, -1, 1, 2, 3, 4])
    k = random.choice([1, 2, 3, 4])
    rhs_const = sol - k
    lhs_exp = sp.expand(2 * x - k)
    rhs_exp = sp.expand(x + rhs_const)
    eq_latex = rf"{base}^{{{sp.latex(lhs_exp)}}} = {base}^{{{sp.latex(rhs_exp)}}}"
    return GeneratedProblemResponse(
        problem_id=f"m1-exp-{random.randint(1000, 9999)}",
        module_id="module_1_indices_surds",
        module_label="Module 1 • Indices & Surds",
        title="Solve the Exponential Equation",
        prompt_text="Solve for x by equating exponents:",
        prompt_latex=eq_latex,
        initial_work_latex=eq_latex,
        target_latex=rf"x = {sol}",
        topic_tag="algebra",
        hint_latex=r"\text{Since } a^u = a^v \text{ (for } a > 0, a \neq 1\text{)}, \text{ set } u = v.",
    )


def _gen_module_2() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["binomial_square", "factor_quadratic", "linear_equation"])

    if variant == "binomial_square":
        a = random.choice([1, 2, 3])
        b = random.choice([-5, -4, -3, -2, 2, 3, 4, 5])
        binomial = a * x + b
        prompt_expr = sp.latex(binomial**2)
        target_expr = sp.latex(sp.expand(binomial**2))
        return GeneratedProblemResponse(
            problem_id=f"m2-sq-{random.randint(1000, 9999)}",
            module_id="module_2_functions_algebra",
            module_label="Module 2 • Algebraic Functions",
            title="Expand the Binomial Square",
            prompt_text="Expand and collect like terms:",
            prompt_latex=prompt_expr,
            initial_work_latex=prompt_expr,
            target_latex=target_expr,
            topic_tag="algebra",
            hint_latex=r"(u + v)^2 = u^2 + 2uv + v^2",
        )

    if variant == "factor_quadratic":
        r1 = random.choice([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])
        r2 = random.choice([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])
        factored = (x - r1) * (x - r2)
        expanded = sp.expand(factored)
        return GeneratedProblemResponse(
            problem_id=f"m2-fac-{random.randint(1000, 9999)}",
            module_id="module_2_functions_algebra",
            module_label="Module 2 • Algebraic Functions",
            title="Factorize the Quadratic",
            prompt_text="Write the quadratic expression in completely factored form:",
            prompt_latex=sp.latex(expanded),
            initial_work_latex=sp.latex(expanded),
            target_latex=sp.latex(sp.factor(expanded)),
            topic_tag="algebra",
            hint_latex=r"\text{Find two numbers whose sum is the } x\text{-coefficient and product is the constant term.}",
        )

    sol = random.choice([-4, -3, -2, -1, 1, 2, 3, 4, 5])
    a = random.choice([3, 4, 5, 6])
    c = random.choice([1, 2])
    b = random.choice([-7, -5, -3, 2, 4, 6])
    d = (a - c) * sol + b
    lhs = sp.expand(a * x + b)
    rhs = sp.expand(c * x + d)
    eq_latex = rf"{sp.latex(lhs)} = {sp.latex(rhs)}"
    return GeneratedProblemResponse(
        problem_id=f"m2-lin-{random.randint(1000, 9999)}",
        module_id="module_2_functions_algebra",
        module_label="Module 2 • Algebraic Functions",
        title="Solve the Linear Equation",
        prompt_text="Isolate x and write your final answer in the form x = k:",
        prompt_latex=eq_latex,
        initial_work_latex=eq_latex,
        target_latex=rf"x = {sol}",
        topic_tag="algebra",
        hint_latex=r"\text{Group all } x\text{-terms on one side and constants on the other.}",
    )


def _gen_module_3() -> GeneratedProblemResponse:
    x, y = sp.symbols("x y")
    variant = random.choice(["line_equation", "circle_expand"])

    if variant == "line_equation":
        m = random.choice([-3, -2, -1, 1, 2, 3, 4])
        c = random.choice([-5, -4, -2, 1, 3, 4, 6])
        x1 = random.choice([-2, -1, 0, 1, 2])
        x2 = x1 + random.choice([2, 3])
        y1 = m * x1 + c
        y2 = m * x2 + c
        target_eq = rf"y = {sp.latex(sp.expand(m * x + c))}"
        return GeneratedProblemResponse(
            problem_id=f"m3-line-{random.randint(1000, 9999)}",
            module_id="module_3_coordinate_geometry",
            module_label="Module 3 • Coordinate Geometry",
            title="Equation of a Straight Line",
            prompt_text=f"Find the equation of the line passing through A({x1}, {y1}) and B({x2}, {y2}) in slope-intercept form:",
            prompt_latex=rf"A({x1},\, {y1}), \quad B({x2},\, {y2})",
            initial_work_latex=rf"m = \frac{{{y2} - ({y1})}}{{{x2} - ({x1})}}",
            target_latex=target_eq,
            topic_tag="geometry",
            hint_latex=r"m = \frac{y_2 - y_1}{x_2 - x_1}, \quad y - y_1 = m(x - x_1)",
        )

    h = random.choice([-4, -3, -2, -1, 1, 2, 3, 4])
    k = random.choice([-4, -3, -2, -1, 1, 2, 3, 4])
    r = random.choice([2, 3, 4, 5])
    lhs_std = (x - h) ** 2 + (y - k) ** 2
    expanded_lhs = sp.expand(lhs_std - r**2)
    return GeneratedProblemResponse(
        problem_id=f"m3-circ-{random.randint(1000, 9999)}",
        module_id="module_3_coordinate_geometry",
        module_label="Module 3 • Coordinate Geometry",
        title="General Form of a Circle",
        prompt_text="Expand the standard circle equation into general form (... = 0):",
        prompt_latex=rf"{sp.latex(lhs_std)} = {r**2}",
        initial_work_latex=rf"{sp.latex(lhs_std)} = {r**2}",
        target_latex=rf"{sp.latex(expanded_lhs)} = 0",
        topic_tag="geometry",
        hint_latex=r"\text{Expand } (x - h)^2 \text{ and } (y - k)^2, \text{ then subtract } r^2.",
    )


def _gen_module_4() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["pythagorean_simplify", "double_angle_simplify", "exact_radian"])

    if variant == "pythagorean_simplify":
        k = random.choice([2, 3, 4, 5])
        use_sin = random.choice([True, False])
        if use_sin:
            prompt_ltx = rf"{k} - {k}\cos^2(x)"
            target_expr = k * sp.sin(x) ** 2
        else:
            prompt_ltx = rf"{k} - {k}\sin^2(x)"
            target_expr = k * sp.cos(x) ** 2
        return GeneratedProblemResponse(
            problem_id=f"m4-pyth-{random.randint(1000, 9999)}",
            module_id="module_4_trigonometry",
            module_label="Module 4 • Trigonometry",
            title="Pythagorean Identity Simplification",
            prompt_text="Factor and simplify using the fundamental Pythagorean identity:",
            prompt_latex=prompt_ltx,
            initial_work_latex=prompt_ltx,
            target_latex=sp.latex(target_expr),
            topic_tag="trig",
            hint_latex=r"\sin^2(x) + \cos^2(x) = 1",
        )

    if variant == "double_angle_simplify":
        k = random.choice([2, 4, 6])
        half_k = k // 2
        prompt_ltx = rf"\frac{{{k}\sin(x)\cos(x)}}{{\sin(2x)}}"
        return GeneratedProblemResponse(
            problem_id=f"m4-dbl-{random.randint(1000, 9999)}",
            module_id="module_4_trigonometry",
            module_label="Module 4 • Trigonometry",
            title="Double-Angle Identity Simplification",
            prompt_text="Simplify the trigonometric fraction:",
            prompt_latex=prompt_ltx,
            initial_work_latex=prompt_ltx,
            target_latex=str(half_k),
            topic_tag="trig",
            hint_latex=r"\sin(2x) = 2\sin(x)\cos(x)",
        )

    angle_pairs = [
        (r"\sin\left(\frac{\pi}{3}\right) + \cos\left(\frac{\pi}{6}\right)", sp.sqrt(3)),
        (r"\sin\left(\frac{\pi}{4}\right) + \cos\left(\frac{\pi}{4}\right)", sp.sqrt(2)),
        (r"2\sin\left(\frac{\pi}{6}\right) + \tan\left(\frac{\pi}{4}\right)", sp.Integer(2)),
    ]
    prompt_ltx, exact_val = random.choice(angle_pairs)
    return GeneratedProblemResponse(
        problem_id=f"m4-rad-{random.randint(1000, 9999)}",
        module_id="module_4_trigonometry",
        module_label="Module 4 • Trigonometry",
        title="Exact Special-Angle Evaluation",
        prompt_text="Evaluate the exact value in simplest radical form:",
        prompt_latex=prompt_ltx,
        initial_work_latex=prompt_ltx,
        target_latex=sp.latex(exact_val),
        topic_tag="trig",
        hint_latex=r"\sin(\tfrac{\pi}{6})=\tfrac{1}{2},\; \sin(\tfrac{\pi}{4})=\tfrac{\sqrt{2}}{2},\; \sin(\tfrac{\pi}{3})=\tfrac{\sqrt{3}}{2}",
    )


def _gen_module_5() -> GeneratedProblemResponse:
    variant = random.choice(["dot_product_2d", "det_2x2"])

    if variant == "dot_product_2d":
        u1, u2 = random.choice([-4, -3, -2, 2, 3, 4, 5]), random.choice([-4, -2, 1, 3, 4, 6])
        v1, v2 = random.choice([-3, -2, 1, 2, 4, 5]), random.choice([-5, -3, -1, 2, 3, 4])
        dot_val = u1 * v1 + u2 * v2
        prompt_ltx = rf"\mathbf{{u}} = \begin{{pmatrix}} {u1} \\ {u2} \end{{pmatrix}}, \quad \mathbf{{v}} = \begin{{pmatrix}} {v1} \\ {v2} \end{{pmatrix}}"
        return GeneratedProblemResponse(
            problem_id=f"m5-dot-{random.randint(1000, 9999)}",
            module_id="module_5_vectors_matrices",
            module_label="Module 5 • Vectors & Matrices",
            title="Scalar (Dot) Product of 2D Vectors",
            prompt_text="Compute the dot product u · v:",
            prompt_latex=prompt_ltx,
            initial_work_latex=rf"({u1})({v1}) + ({u2})({v2})",
            target_latex=str(dot_val),
            topic_tag="vectors",
            hint_latex=r"\mathbf{u}\cdot\mathbf{v} = u_1 v_1 + u_2 v_2",
        )

    a, b = random.choice([2, 3, 4, 5]), random.choice([-3, -2, 1, 2, 4])
    c, d = random.choice([-2, 1, 2, 3]), random.choice([2, 3, 4, 5])
    det_val = a * d - b * c
    prompt_ltx = rf"\det \begin{{pmatrix}} {a} & {b} \\ {c} & {d} \end{{pmatrix}}"
    return GeneratedProblemResponse(
        problem_id=f"m5-det-{random.randint(1000, 9999)}",
        module_id="module_5_vectors_matrices",
        module_label="Module 5 • Vectors & Matrices",
        title="Determinant of a 2×2 Matrix",
        prompt_text="Evaluate the determinant (oriented area scale factor):",
        prompt_latex=prompt_ltx,
        initial_work_latex=rf"({a})({d}) - ({b})({c})",
        target_latex=str(det_val),
        topic_tag="matrices",
        hint_latex=r"\det \begin{pmatrix} a & b \\ c & d \end{pmatrix} = ad - bc",
    )


def _gen_module_6() -> GeneratedProblemResponse:
    i_sym = sp.Symbol("i")
    variant = random.choice(["complex_multiply", "complex_modulus"])

    if variant == "complex_multiply":
        a = random.choice([1, 2, 3, 4])
        b = random.choice([-3, -2, 2, 3, 4])
        c = random.choice([1, 2, 3])
        d = random.choice([-4, -2, 2, 3])
        z1 = a + b * i_sym
        z2 = c + d * i_sym
        prod = sp.rem(sp.expand(z1 * z2), i_sym**2 + 1)
        prompt_ltx = rf"\left({sp.latex(z1)}\right)\left({sp.latex(z2)}\right)"
        return GeneratedProblemResponse(
            problem_id=f"m6-cmul-{random.randint(1000, 9999)}",
            module_id="module_6_complex_binomial",
            module_label="Module 6 • Complex Numbers & Binomial",
            title="Complex Number Multiplication",
            prompt_text="Expand and simplify into standard Cartesian form a + bi (using i² = -1):",
            prompt_latex=prompt_ltx,
            initial_work_latex=prompt_ltx,
            target_latex=sp.latex(prod),
            topic_tag="complex",
            hint_latex=r"(a + bi)(c + di) = (ac - bd) + (ad + bc)i",
        )

    triples = [(3, 4, 5), (4, -3, 5), (5, 12, 13), (-8, 15, 17), (6, 8, 10)]
    re_part, im_part, mod_val = random.choice(triples)
    z = re_part + im_part * i_sym
    prompt_ltx = rf"\left|{sp.latex(z)}\right|"
    return GeneratedProblemResponse(
        problem_id=f"m6-cmod-{random.randint(1000, 9999)}",
        module_id="module_6_complex_binomial",
        module_label="Module 6 • Complex Numbers & Binomial",
        title="Modulus of a Complex Number",
        prompt_text="Calculate the exact modulus |z|:",
        prompt_latex=prompt_ltx,
        initial_work_latex=rf"\sqrt{{({re_part})^2 + ({im_part})^2}}",
        target_latex=str(mod_val),
        topic_tag="complex",
        hint_latex=r"|a + bi| = \sqrt{a^2 + b^2}",
    )


def _gen_module_7() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["poly_deriv", "chain_trig_deriv", "chain_power_deriv"])

    if variant == "poly_deriv":
        a = random.choice([2, 3, 4])
        b = random.choice([-5, -3, -2, 2, 4, 5])
        c = random.choice([-6, -4, -1, 3, 7])
        d = random.choice([-9, -2, 5, 11])
        poly = a * x**3 + b * x**2 + c * x + d
        deriv = sp.diff(poly, x)
        return GeneratedProblemResponse(
            problem_id=f"m7-poly-{random.randint(1000, 9999)}",
            module_id="module_7_differential_calculus",
            module_label="Module 7 • Differential Calculus",
            title="Polynomial Differentiation",
            prompt_text="Differentiate the polynomial with respect to x:",
            prompt_latex=rf"\frac{{d}}{{dx}}\left({sp.latex(poly)}\right)",
            initial_work_latex=rf"\frac{{d}}{{dx}}\left({sp.latex(poly)}\right)",
            target_latex=sp.latex(deriv),
            topic_tag="differentiation",
            hint_latex=r"\frac{d}{dx}(x^n) = n x^{n-1}",
        )

    if variant == "chain_trig_deriv":
        k = random.choice([2, 3, 4, 5, 6])
        use_sin = random.choice([True, False])
        fn = sp.sin(k * x) if use_sin else sp.cos(k * x)
        deriv = sp.diff(fn, x)
        return GeneratedProblemResponse(
            problem_id=f"m7-trig-{random.randint(1000, 9999)}",
            module_id="module_7_differential_calculus",
            module_label="Module 7 • Differential Calculus",
            title="Chain Rule with Trigonometric Functions",
            prompt_text="Find the derivative with respect to x:",
            prompt_latex=rf"\frac{{d}}{{dx}}\big[{sp.latex(fn)}\big]",
            initial_work_latex=rf"\frac{{d}}{{dx}}\big[{sp.latex(fn)}\big]",
            target_latex=sp.latex(deriv),
            topic_tag="differentiation",
            hint_latex=r"\frac{d}{dx}[f(kx)] = k\,f'(kx)",
        )

    a = random.choice([2, 3, 4])
    b = random.choice([-3, -1, 1, 2, 5])
    n = random.choice([3, 4, 5])
    expr = (a * x + b) ** n
    deriv = sp.diff(expr, x)
    return GeneratedProblemResponse(
        problem_id=f"m7-pow-{random.randint(1000, 9999)}",
        module_id="module_7_differential_calculus",
        module_label="Module 7 • Differential Calculus",
        title="General Power & Chain Rule",
        prompt_text="Differentiate using the Chain Rule:",
        prompt_latex=rf"\frac{{d}}{{dx}}\big[{sp.latex(expr)}\big]",
        initial_work_latex=rf"\frac{{d}}{{dx}}\big[{sp.latex(expr)}\big]",
        target_latex=sp.latex(deriv),
        topic_tag="differentiation",
        hint_latex=r"\frac{d}{dx}[(ax + b)^n] = n(ax + b)^{n-1}\cdot a",
    )


def _gen_module_8() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["indefinite_poly", "definite_linear"])

    if variant == "indefinite_poly":
        a = random.choice([3, 6, 9])
        b = random.choice([2, 4, 6])
        c = random.choice([-5, -2, 1, 4, 7])
        integrand = a * x**2 + b * x + c
        antideriv = sp.integrate(integrand, x)
        return GeneratedProblemResponse(
            problem_id=f"m8-indef-{random.randint(1000, 9999)}",
            module_id="module_8_integral_calculus",
            module_label="Module 8 • Integral Calculus",
            title="Indefinite Polynomial Integral",
            prompt_text="Evaluate the indefinite integral (include + C):",
            prompt_latex=rf"\int \left({sp.latex(integrand)}\right) dx",
            initial_work_latex=rf"\int \left({sp.latex(integrand)}\right) dx",
            target_latex=rf"{sp.latex(antideriv)} + C",
            topic_tag="integration",
            require_constant_of_integration=True,
            hint_latex=r"\int x^n \, dx = \frac{x^{n+1}}{n+1} + C \quad (n \neq -1)",
        )

    k = random.choice([2, 4, 6])
    upper = random.choice([2, 3, 4])
    integrand = k * x
    exact_area = sp.integrate(integrand, (x, 0, upper))
    return GeneratedProblemResponse(
        problem_id=f"m8-def-{random.randint(1000, 9999)}",
        module_id="module_8_integral_calculus",
        module_label="Module 8 • Integral Calculus",
        title="Definite Integral (Area Under Curve)",
        prompt_text="Evaluate the exact value of the definite integral:",
        prompt_latex=rf"\int_0^{{{upper}}} {sp.latex(integrand)} \, dx",
        initial_work_latex=rf"\left[ {sp.latex(sp.integrate(integrand, x))} \right]_0^{{{upper}}}",
        target_latex=sp.latex(exact_area),
        topic_tag="integration",
        require_constant_of_integration=False,
        hint_latex=r"\int_a^b f(x)\,dx = F(b) - F(a)",
    )


def _gen_uni_linalg() -> GeneratedProblemResponse:
    lam = sp.Symbol("lambda")
    variant = random.choice(["det_3x3", "charpoly_2x2", "orthogonal_3d"])

    if variant == "det_3x3":
        d1, d2, d3 = random.choice([2, 3, -2]), random.choice([1, 4, -3]), random.choice([2, 5, -1])
        u12, u13, u23 = random.choice([-2, 1, 3]), random.choice([0, 2, -1]), random.choice([1, -2, 4])
        mat = sp.Matrix([[d1, u12, u13], [0, d2, u23], [0, 0, d3]])
        det_val = d1 * d2 * d3
        return GeneratedProblemResponse(
            problem_id=f"uni-la-det-{random.randint(1000, 9999)}",
            module_id="uni_linalg_matrices",
            module_label="University Linear Algebra • Matrices",
            title="Determinant of a 3×3 Upper-Triangular Matrix",
            prompt_text="Evaluate det(A) for the 3×3 matrix:",
            prompt_latex=rf"\det {sp.latex(mat)}",
            initial_work_latex=rf"({d1})({d2})({d3})",
            target_latex=str(det_val),
            topic_tag="matrices",
            hint_latex=r"\text{The determinant of a triangular matrix equals the product of its diagonal entries.}",
        )

    if variant == "charpoly_2x2":
        a = random.choice([1, 2, 3, 4])
        b = random.choice([1, 2, -1])
        c = random.choice([2, 3, -2])
        d = random.choice([1, 2, 3, 5])
        mat = sp.Matrix([[a, b], [c, d]])
        cp = sp.expand((a - lam) * (d - lam) - b * c)
        return GeneratedProblemResponse(
            problem_id=f"uni-la-cp-{random.randint(1000, 9999)}",
            module_id="uni_linalg_matrices",
            module_label="University Linear Algebra • Eigenvalues",
            title="Characteristic Polynomial det(A - λI)",
            prompt_text="Expand the characteristic polynomial p(λ) = det(A - λI) in terms of λ:",
            prompt_latex=rf"A = {sp.latex(mat)}",
            initial_work_latex=rf"({a} - \lambda)({d} - \lambda) - ({b})({c})",
            target_latex=sp.latex(cp),
            topic_tag="matrices",
            hint_latex=r"\det(A - \lambda I) = \lambda^2 - \operatorname{tr}(A)\lambda + \det(A)",
        )

    u1, u2 = random.choice([1, 2, 3]), random.choice([-2, 2, 4])
    v1, v2 = -u2, u1
    k = random.choice([-3, -2, 2, 3, 5])
    prompt_ltx = rf"\mathbf{{u}} = \begin{{pmatrix}} {u1} \\ {u2} \\ {k} \end{{pmatrix}}, \quad \mathbf{{v}} = \begin{{pmatrix}} {v1} \\ {v2} \\ 0 \end{{pmatrix}}"
    return GeneratedProblemResponse(
        problem_id=f"uni-la-orth-{random.randint(1000, 9999)}",
        module_id="uni_linalg_matrices",
        module_label="University Linear Algebra • Inner Products",
        title="3D Euclidean Inner Product",
        prompt_text="Compute the inner product ⟨u, v⟩ = uᵀv in ℝ³:",
        prompt_latex=prompt_ltx,
        initial_work_latex=rf"({u1})({v1}) + ({u2})({v2}) + ({k})(0)",
        target_latex="0",
        topic_tag="vectors",
        hint_latex=r"\langle \mathbf{u}, \mathbf{v} \rangle = u_1 v_1 + u_2 v_2 + u_3 v_3",
    )


def _gen_uni_multivar() -> GeneratedProblemResponse:
    x, y = sp.symbols("x y")
    variant = random.choice(["partial_x", "partial_y", "double_integral"])

    if variant == "partial_x":
        a = random.choice([2, 3, 4])
        b = random.choice([2, 3, 5])
        c = random.choice([-4, -2, 3, 6])
        f_expr = a * x**3 * y**2 + b * x * y**4 + c * y**2
        fx_expr = sp.diff(f_expr, x)
        return GeneratedProblemResponse(
            problem_id=f"uni-mv-px-{random.randint(1000, 9999)}",
            module_id="uni_multivar_calc",
            module_label="University Multivariable Calculus • Partials",
            title="First-Order Partial Derivative ∂f/∂x",
            prompt_text="Compute the partial derivative ∂f/∂x (treating y as a constant):",
            prompt_latex=rf"f(x, y) = {sp.latex(f_expr)}",
            initial_work_latex=rf"\frac{{\partial}}{{\partial x}}\left({sp.latex(f_expr)}\right)",
            target_latex=sp.latex(fx_expr),
            topic_tag="differentiation",
            hint_latex=r"\text{Hold } y \text{ fixed and differentiate with respect to } x.",
        )

    if variant == "partial_y":
        a = random.choice([2, 3, 5])
        b = random.choice([-3, -2, 2, 4])
        f_expr = a * x**2 * y**3 + b * x**4 * y + 7 * x
        fy_expr = sp.diff(f_expr, y)
        return GeneratedProblemResponse(
            problem_id=f"uni-mv-py-{random.randint(1000, 9999)}",
            module_id="uni_multivar_calc",
            module_label="University Multivariable Calculus • Partials",
            title="First-Order Partial Derivative ∂f/∂y",
            prompt_text="Compute the partial derivative ∂f/∂y (treating x as a constant):",
            prompt_latex=rf"f(x, y) = {sp.latex(f_expr)}",
            initial_work_latex=rf"\frac{{\partial}}{{\partial y}}\left({sp.latex(f_expr)}\right)",
            target_latex=sp.latex(fy_expr),
            topic_tag="differentiation",
            hint_latex=r"\text{Hold } x \text{ fixed and differentiate with respect to } y.",
        )

    k = random.choice([2, 4, 6])
    x_hi = random.choice([1, 2, 3])
    y_hi = random.choice([1, 2])
    integrand = k * x * y
    exact_val = sp.integrate(sp.integrate(integrand, (y, 0, y_hi)), (x, 0, x_hi))
    return GeneratedProblemResponse(
        problem_id=f"uni-mv-dbl-{random.randint(1000, 9999)}",
        module_id="uni_multivar_calc",
        module_label="University Multivariable Calculus • Multiple Integrals",
        title="Iterated Double Integral over a Rectangle",
        prompt_text="Evaluate the iterated double integral:",
        prompt_latex=rf"\int_0^{{{x_hi}}} \int_0^{{{y_hi}}} {sp.latex(integrand)} \, dy \, dx",
        initial_work_latex=rf"\int_0^{{{x_hi}}} \left[ {sp.latex(sp.integrate(integrand, y))} \right]_0^{{{y_hi}}} dx",
        target_latex=sp.latex(exact_val),
        topic_tag="integration",
        hint_latex=r"\text{Integrate with respect to } y \text{ first, then integrate the result with respect to } x.",
    )


def _gen_uni_ode() -> GeneratedProblemResponse:
    x, y = sp.symbols("x y")
    variant = random.choice(["ivp_poly", "ivp_exp", "div_2d"])

    if variant == "ivp_poly":
        k = random.choice([2, 4, 6])
        c0 = random.choice([-3, -1, 2, 5])
        rhs = k * x
        sol_expr = sp.Rational(k, 2) * x**2 + c0
        return GeneratedProblemResponse(
            problem_id=f"uni-ode-poly-{random.randint(1000, 9999)}",
            module_id="uni_ode_systems",
            module_label="University ODEs • Initial Value Problems",
            title="Solve the Separable Initial Value Problem",
            prompt_text=f"Find y(x) satisfying the ODE with initial condition y(0) = {c0}:",
            prompt_latex=rf"\frac{{dy}}{{dx}} = {sp.latex(rhs)}, \quad y(0) = {c0}",
            initial_work_latex=rf"y(x) = \int {sp.latex(rhs)}\,dx + C",
            target_latex=rf"y = {sp.latex(sol_expr)}",
            topic_tag="integration",
            hint_latex=r"\text{Integrate both sides with respect to } x \text{ and substitute } x = 0,\; y = y(0).",
        )

    if variant == "ivp_exp":
        a = random.choice([2, 3, 4, 5])
        c0 = random.choice([2, 3, 4, 6])
        sol_expr = c0 * sp.exp(-a * x)
        return GeneratedProblemResponse(
            problem_id=f"uni-ode-exp-{random.randint(1000, 9999)}",
            module_id="uni_ode_systems",
            module_label="University ODEs • First-Order Linear",
            title="First-Order Exponential Decay IVP",
            prompt_text=f"Solve the linear ODE subject to y(0) = {c0}:",
            prompt_latex=rf"\frac{{dy}}{{dx}} + {a}y = 0, \quad y(0) = {c0}",
            initial_work_latex=rf"y(x) = C e^{{-{a}x}}",
            target_latex=rf"y = {sp.latex(sol_expr)}",
            topic_tag="differentiation",
            hint_latex=r"\text{The general solution to } y' + ay = 0 \text{ is } y(x) = y(0)e^{-ax}.",
        )

    a = random.choice([2, 3, 4])
    b = random.choice([-3, -2, 2, 5])
    P = a * x**2 + 3 * y
    Q = b * x * y + 4 * x
    div_expr = sp.diff(P, x) + sp.diff(Q, y)
    return GeneratedProblemResponse(
        problem_id=f"uni-ode-div-{random.randint(1000, 9999)}",
        module_id="uni_ode_systems",
        module_label="University Vector Calculus • Divergence",
        title="Divergence of a 2D Vector Field",
        prompt_text="Compute the scalar divergence div F = ∂P/∂x + ∂Q/∂y:",
        prompt_latex=rf"\mathbf{{F}}(x, y) = \left\langle {sp.latex(P)},\; {sp.latex(Q)} \right\rangle",
        initial_work_latex=rf"\frac{{\partial}}{{\partial x}}\left({sp.latex(P)}\right) + \frac{{\partial}}{{\partial y}}\left({sp.latex(Q)}\right)",
        target_latex=sp.latex(div_expr),
        topic_tag="differentiation",
        hint_latex=r"\nabla \cdot \langle P, Q \rangle = \frac{\partial P}{\partial x} + \frac{\partial Q}{\partial y}",
    )


def _gen_uni_fourier() -> GeneratedProblemResponse:
    x = sp.Symbol("x", real=True)
    amp = random.choice([2, 3, 4, 5])
    b1 = sp.simplify(sp.Rational(2, 1) / sp.pi * sp.integrate(amp * sp.sin(x), (x, 0, sp.pi)))
    return GeneratedProblemResponse(
        problem_id=f"uni-fourier-b1-{random.randint(1000, 9999)}",
        module_id="uni_fourier_pde",
        module_label="University Fourier Series • Harmonic Coefficients",
        title="Fundamental Fourier Sine Coefficient b₁",
        prompt_text=f"Compute the fundamental Fourier sine coefficient b₁ for f(x) = {amp} on (0, π):",
        prompt_latex=rf"b_1 = \frac{{2}}{{\pi}} \int_0^{{\pi}} {amp}\sin(x)\,dx",
        initial_work_latex=rf"\frac{{2}}{{\pi}} \left[ -{amp}\cos(x) \right]_0^{{\pi}}",
        target_latex=sp.latex(b1),
        topic_tag="integration",
        hint_latex=r"b_n = \frac{2}{L}\int_0^L f(x)\sin(n\pi x/L)\,dx",
    )

def _gen_uni_complex() -> GeneratedProblemResponse:
    res_val = random.choice([2, 3, 4, 5])
    pole = random.choice([1, 2, 3])
    ans = 2 * sp.pi * sp.I * res_val
    return GeneratedProblemResponse(
        problem_id=f"uni-complex-res-{random.randint(1000, 9999)}",
        module_id="uni_complex_analysis",
        module_label="University Complex Analysis • Residue Theorem",
        title="Cauchy Residue Contour Integral",
        prompt_text=f"Evaluate the positively oriented contour integral around |z| = {pole + 1}:",
        prompt_latex=rf"\oint_{{|z|={pole + 1}}} \frac{{{res_val}}}{{z - {pole}}}\,dz",
        initial_work_latex=rf"2\pi i \cdot \operatorname{{Res}}_{{z={pole}}}\!\left(\frac{{{res_val}}}{{z - {pole}}}\right)",
        target_latex=sp.latex(ans),
        topic_tag="integration",
        hint_latex=r"\oint_C g(z)\,dz = 2\pi i \sum \operatorname{Res}(g, z_k)",
    )

GENERATORS = {
    "module_1_indices_surds": _gen_module_1,
    "module_2_functions_algebra": _gen_module_2,
    "module_3_coordinate_geometry": _gen_module_3,
    "module_4_trigonometry": _gen_module_4,
    "module_5_vectors_matrices": _gen_module_5,
    "module_6_complex_binomial": _gen_module_6,
    "module_7_differential_calculus": _gen_module_7,
    "module_8_integral_calculus": _gen_module_8,
    "uni_linalg_matrices": _gen_uni_linalg,
    "uni_multivar_calc": _gen_uni_multivar,
    "uni_ode_systems": _gen_uni_ode,
    "uni_fourier_pde": _gen_uni_fourier,
    "uni_complex_analysis": _gen_uni_complex,
}


@router.post("", response_model=GeneratedProblemResponse)
async def generate_problem(payload: GenerateProblemRequest, request: Request) -> GeneratedProblemResponse:
    return await request.app.state.workers.run("generate", payload, request)


def _generate_problem(payload: GenerateProblemRequest) -> GeneratedProblemResponse:
    """Generate a randomized pre-university or university problem."""
    token = _request_rng.set(_stdlib_random.Random(payload.seed) if payload.seed is not None else None)
    try:
        if payload.module_id == "all":
            pre_uni_keys = [k for k in GENERATORS if k.startswith("module_")]
            chosen_key = random.choice(pre_uni_keys)
        else:
            chosen_key = payload.module_id
        return GENERATORS[chosen_key]()
    finally:
        _request_rng.reset(token)


class GenerateExamRequest(BaseModel, extra="forbid"):
    seed: int | None = Field(default=None, description="Optional deterministic RNG seed")
    modules: list[ModuleId] = Field(min_length=1,max_length=16,
        default=[
            "module_1_indices_surds",
            "module_2_functions_algebra",
            "module_3_coordinate_geometry",
            "module_4_trigonometry",
            "module_7_differential_calculus",
            "module_8_integral_calculus",
        ]
    )


@router.post("/exam", response_model=list[GeneratedProblemResponse])
async def generate_exam_paper(payload: GenerateExamRequest, request: Request) -> list[GeneratedProblemResponse]:
    return await request.app.state.workers.run("exam", payload, request)


def _generate_exam_paper(payload: GenerateExamRequest) -> list[GeneratedProblemResponse]:
    """Generate a multi-question exam paper across specified syllabus modules."""
    token = _request_rng.set(_stdlib_random.Random(payload.seed) if payload.seed is not None else None)
    try:
        questions: list[GeneratedProblemResponse] = []
        seen_titles: set[str] = set()

        for mod in payload.modules:
            key = random.choice(list(GENERATORS.keys())) if mod == "all" else mod
            candidate = GENERATORS[key]()
            for _ in range(4):
                if candidate.title not in seen_titles:
                    break
                candidate = GENERATORS[key]()
            seen_titles.add(candidate.title)
            questions.append(candidate)

        return questions
    finally:
        _request_rng.reset(token)
