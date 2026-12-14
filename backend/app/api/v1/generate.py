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
from pydantic import BaseModel, Field, model_validator
import sympy as sp
from .cambridge_bank import TOPICS_BY_MODULE, make_question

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
    "igcse_1_number", "igcse_2_algebra", "igcse_3_geometry",
    "igcse_4_trig_vectors", "igcse_5_prob_stats",
    "alevel_p1_pure", "alevel_p3_pure", "alevel_m1_mechanics",
    "alevel_s1_stats", "alevel_s2_stats",
]


class GenerateProblemRequest(BaseModel, extra="forbid"):
    module_id: ModuleId = Field(default="all")
    difficulty: Literal["foundation", "standard", "exam", "challenge"] = Field(default="standard")
    seed: int | None = Field(default=None, description="Optional deterministic RNG seed")
    topic_id: str | None = Field(default=None, max_length=5, description="9709 syllabus section or mixed")

    @model_validator(mode="after")
    def _validate_topic(self) -> "GenerateProblemRequest":
        if self.topic_id is not None:
            allowed = TOPICS_BY_MODULE.get(self.module_id)
            if allowed is None or (self.topic_id != "mixed" and self.topic_id not in allowed):
                raise ValueError("Select a topic belonging to the chosen Cambridge paper.")
        elif self.difficulty == "exam":
            raise ValueError("Exam-practice difficulty requires a Cambridge topic selection.")
        return self


class MarkSchemeStep(BaseModel):
    step_index: int = Field(ge=1)
    mark_code: Literal["M1", "M2", "A1", "A2", "B1", "B2"]
    marks: int = Field(ge=1, le=4)
    criterion: str
    working_latex: str


_CAMBRIDGE_CRITERIA: dict[str, tuple[str, str, str, int, int, int]] = {
    "ig1-": (
        "Identify base prime/ratio/bound factor and set up exact numerical relation",
        "Execute exact rational/surd/standard-form arithmetic without premature rounding",
        "State simplified exact value in required IGCSE 0580 form",
        1, 2, 1,
    ),
    "ig2-": (
        "Form valid algebraic equation, inverse relation, or sequence nth-term expression",
        "Isolate target variable or simplify algebraic fraction cleanly",
        "State final exact algebraic solution / expression",
        2, 1, 1,
    ),
    "ig3-": (
        "Apply circle theorem, mensuration formula, or similarity scale factor",
        "Substitute exact geometric dimensions and simplify",
        "State exact geometric measure with correct units/form",
        1, 2, 1,
    ),
    "ig4-": (
        "Select appropriate sine/cosine rule, bearing angle, or vector component relation",
        "Evaluate trigonometric ratio or resultant vector components",
        "State final exact trigonometric / vector result",
        2, 1, 1,
    ),
    "ig5-": (
        "Construct valid probability space or frequency/mean relation",
        "Combine conditional/combined probabilities or statistical totals accurately",
        "State simplified exact probability or statistical measure",
        1, 1, 1,
    ),
    "alp1-": (
        "Apply Pure Mathematics 1 technique (completed square, derivative, or antiderivative)",
        "Substitute boundary limits or equate coefficients accurately",
        "Obtain exact simplified Pure 1 answer",
        2, 2, 1,
    ),
    "alp3-": (
        "Set up Pure Mathematics 3 cover-up decomposition, integration by parts, or Argand modulus",
        "Evaluate algebraic constants, boundary terms, or real/imaginary components",
        "State exact simplified Pure 3 result",
        2, 2, 1,
    ),
    "alm1-": (
        "Resolve forces, apply SUVAT kinematics, or conserve linear momentum",
        "Solve resulting dynamical equation with consistent SI sign convention",
        "State exact magnitude/velocity in SI units",
        2, 2, 1,
    ),
    "als1-": (
        "Identify discrete/binomial/normal distribution parameters and probability model",
        "Apply exact combinatorial, expectation, or variance identity",
        "State exact simplified Statistics 1 result",
        2, 1, 1,
    ),
    "als2-": (
        "Formulate linear combination variance identity, PDF normalization integral, or Poisson PMF",
        "Evaluate exact integral limits or factorial/exponential terms",
        "State exact simplified Statistics 2 answer",
        2, 2, 1,
    ),
}


def _synthesize_mark_scheme(problem: "GeneratedProblemResponse") -> list[MarkSchemeStep]:
    prefix = next((p for p in _CAMBRIDGE_CRITERIA if problem.problem_id.startswith(p)), None)
    if prefix:
        m_crit, a_crit, b_crit, m_pts, a_pts, b_pts = _CAMBRIDGE_CRITERIA[prefix]
        m_code: Literal["M1", "M2"] = "M2" if m_pts == 2 else "M1"
        a_code: Literal["A1", "A2"] = "A2" if a_pts == 2 else "A1"
        return [
            MarkSchemeStep(
                step_index=1,
                mark_code=m_code,
                marks=m_pts,
                criterion=m_crit,
                working_latex=problem.initial_work_latex,
            ),
            MarkSchemeStep(
                step_index=2,
                mark_code=a_code,
                marks=a_pts,
                criterion=a_crit,
                working_latex=problem.hint_latex,
            ),
            MarkSchemeStep(
                step_index=3,
                mark_code="B1",
                marks=b_pts,
                criterion=b_crit,
                working_latex=problem.target_latex,
            ),
        ]
    return [
        MarkSchemeStep(
            step_index=1,
            mark_code="M1",
            marks=1,
            criterion="Set up valid symbolic transformation from problem statement",
            working_latex=problem.initial_work_latex,
        ),
        MarkSchemeStep(
            step_index=2,
            mark_code="A1",
            marks=1,
            criterion="Simplify intermediate symbolic expression accurately",
            working_latex=problem.hint_latex,
        ),
        MarkSchemeStep(
            step_index=3,
            mark_code="B1",
            marks=1,
            criterion="State final exact canonical answer",
            working_latex=problem.target_latex,
        ),
    ]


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
    total_marks: int = 3
    mark_scheme: list[MarkSchemeStep] = Field(default_factory=list)
    syllabus_topic_id: str | None = None
    practice_difficulty: Literal["foundation", "standard", "exam", "challenge"] | None = None
    answer_unit: str = ""
    hint_text: str | None = None

    @model_validator(mode="after")
    def _populate_mark_scheme(self) -> "GeneratedProblemResponse":
        if not self.mark_scheme:
            self.mark_scheme = _synthesize_mark_scheme(self)
        self.total_marks = sum(step.marks for step in self.mark_scheme)
        return self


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



def _gen_igcse_1() -> GeneratedProblemResponse:
    variant = random.choice(["bounds_area", "compound_interest", "ratio_proportion"])
    if variant == "bounds_area":
        l, w = random.choice([(12, 8), (15, 6), (20, 9), (14, 5)])
        upper = sp.Rational(l * 10 + 5, 10) * sp.Rational(w * 10 + 5, 10)
        return GeneratedProblemResponse(
            problem_id=f"igcse1-bnd-{random.randint(1000, 9999)}",
            module_id="igcse_1_number",
            module_label="IGCSE (0580) • Number & Proportion",
            title="Upper Bound of Rectangular Area",
            prompt_text=f"A rectangle measures {l} cm by {w} cm, each rounded to the nearest cm. Find the upper bound of its area in cm²:",
            prompt_latex=rf"A_{{\max}} = ({l} + 0.5) \times ({w} + 0.5)",
            initial_work_latex=rf"({l} + 0.5) \times ({w} + 0.5)",
            target_latex=sp.latex(upper),
            topic_tag="algebra",
            hint_latex=r"\text{Add } 0.5\text{ cm to both rounded dimensions before multiplying.}",
        )
    if variant == "compound_interest":
        p = random.choice([1000, 2000, 2500, 4000])
        r = random.choice([4, 5, 10])
        n = random.choice([2, 3])
        amt = sp.Rational(p, 1) * (1 + sp.Rational(r, 100)) ** n
        return GeneratedProblemResponse(
            problem_id=f"igcse1-cmp-{random.randint(1000, 9999)}",
            module_id="igcse_1_number",
            module_label="IGCSE (0580) • Number & Proportion",
            title="Compound Interest Growth",
            prompt_text=f"Calculate the exact final amount when ${p} is invested at {r}% compound interest per year for {n} years:",
            prompt_latex=rf"A = {p}\left(1 + \frac{{{r}}}{{100}}\right)^{{{n}}}",
            initial_work_latex=rf"{p}\left(1 + \frac{{{r}}}{{100}}\right)^{{{n}}}",
            target_latex=sp.latex(amt),
            topic_tag="algebra",
            hint_latex=rf"\text{{Multiply }} {p} \text{{ by }} (1 + {r}/100)^{{{n}}}.",
        )
    a, b = random.choice([(3, 5), (2, 7), (4, 9), (5, 3)])
    total = (a + b) * random.choice([12, 15, 20, 25])
    larger = sp.Rational(max(a, b) * total, a + b)
    return GeneratedProblemResponse(
        problem_id=f"igcse1-rat-{random.randint(1000, 9999)}",
        module_id="igcse_1_number",
        module_label="IGCSE (0580) • Number & Proportion",
        title="Proportional Division",
        prompt_text=f"Share {total} in the ratio {a}:{b} and state the larger share:",
        prompt_latex=rf"\text{{Larger share of }} {total} \text{{ in ratio }} {a}:{b}",
        initial_work_latex=rf"\frac{{{max(a, b)}}}{{{a}+{b}}} \times {total}",
        target_latex=sp.latex(larger),
        topic_tag="algebra",
        hint_latex=rf"\text{{Divide }} {total} \text{{ by }} {a + b} \text{{ parts, then multiply by }} {max(a, b)}.",
    )


def _gen_igcse_2() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["factor_quad", "alg_fraction", "nth_term"])
    if variant == "factor_quad":
        r1 = random.choice([-5, -4, -3, -2, 2, 3, 4, 5])
        r2 = random.choice([-4, -3, -1, 1, 2, 3, 5])
        expr = sp.expand((x - r1) * (x - r2))
        factored = sp.factor(expr)
        return GeneratedProblemResponse(
            problem_id=f"igcse2-fac-{random.randint(1000, 9999)}",
            module_id="igcse_2_algebra",
            module_label="IGCSE (0580) • Algebra & Graphs",
            title="Factorise Quadratic Expression",
            prompt_text="Factorise completely:",
            prompt_latex=sp.latex(expr),
            initial_work_latex=sp.latex(expr),
            target_latex=sp.latex(factored),
            topic_tag="algebra",
            hint_latex=rf"\text{{Find two integers whose sum is }} {-r1 - r2} \text{{ and product is }} {r1 * r2}.",
        )
    if variant == "alg_fraction":
        a, b = random.choice([(2, 3), (3, 4), (4, 5), (5, 2)])
        expr = sp.Rational(a, 1) / (x + 1) + sp.Rational(b, 1) / (x + 2)
        combined = sp.together(expr)
        return GeneratedProblemResponse(
            problem_id=f"igcse2-frc-{random.randint(1000, 9999)}",
            module_id="igcse_2_algebra",
            module_label="IGCSE (0580) • Algebra & Graphs",
            title="Combine Algebraic Fractions",
            prompt_text="Write as a single simplified fraction:",
            prompt_latex=sp.latex(expr),
            initial_work_latex=sp.latex(expr),
            target_latex=sp.latex(combined),
            topic_tag="algebra",
            hint_latex=r"\text{Use the common denominator } (x+1)(x+2).",
        )
    n = sp.Symbol("n")
    d = random.choice([3, 4, 5, 7])
    c = random.choice([-2, 1, 3, 6])
    seq = [d * k + c for k in range(1, 5)]
    nth = d * n + c
    return GeneratedProblemResponse(
        problem_id=f"igcse2-seq-{random.randint(1000, 9999)}",
        module_id="igcse_2_algebra",
        module_label="IGCSE (0580) • Algebra & Graphs",
        title="Linear Sequence nth Term",
        prompt_text=f"Find an expression in terms of n for the nth term of the sequence {', '.join(map(str, seq))}, ...:",
        prompt_latex=rf"u_1={seq[0]},\; u_2={seq[1]},\; u_3={seq[2]},\; u_4={seq[3]}",
        initial_work_latex=r"u_n = u_1 + (n-1)d",
        target_latex=sp.latex(nth),
        topic_tag="algebra",
        hint_latex=rf"\text{{Common difference }} d = {d}; \text{{ evaluate }} {d}n + ({seq[0]} - {d}).",
    )


def _gen_igcse_3() -> GeneratedProblemResponse:
    variant = random.choice(["sector_area", "line_gradient", "sphere_volume"])
    if variant == "sector_area":
        r = random.choice([6, 9, 12, 15])
        theta = random.choice([60, 90, 120, 150])
        area = sp.Rational(theta, 360) * sp.pi * (r ** 2)
        return GeneratedProblemResponse(
            problem_id=f"igcse3-sec-{random.randint(1000, 9999)}",
            module_id="igcse_3_geometry",
            module_label="IGCSE (0580) • Coordinate Geometry & Mensuration",
            title="Exact Area of a Circular Sector",
            prompt_text=f"Find the exact area (in terms of π) of a sector of radius {r} cm and angle {theta}°:",
            prompt_latex=rf"A = \frac{{{theta}}}{{360}} \pi ({r})^2",
            initial_work_latex=rf"\frac{{{theta}}}{{360}} \pi \cdot {r**2}",
            target_latex=sp.latex(area),
            topic_tag="geometry",
            hint_latex=rf"\text{{Simplify }} \frac{{{theta}}}{{360}} \times {r**2}\pi.",
        )
    if variant == "line_gradient":
        x1, y1 = random.choice([(1, 2), (2, -1), (-2, 4)])
        m = random.choice([-3, -2, 2, 3, 4])
        dx = random.choice([2, 3])
        x2, y2 = x1 + dx, y1 + m * dx
        return GeneratedProblemResponse(
            problem_id=f"igcse3-grd-{random.randint(1000, 9999)}",
            module_id="igcse_3_geometry",
            module_label="IGCSE (0580) • Coordinate Geometry & Mensuration",
            title="Perpendicular Line Gradient",
            prompt_text=f"Find the gradient of a line perpendicular to the line joining ({x1}, {y1}) and ({x2}, {y2}):",
            prompt_latex=rf"m_{{\perp}} = -\frac{{1}}{{m_{{AB}}}}",
            initial_work_latex=rf"-\frac{{{x2 - x1}}}{{{y2 - y1}}}",
            target_latex=sp.latex(sp.Rational(-1, m)),
            topic_tag="geometry",
            hint_latex=rf"\text{{First find }} m_{{AB}} = \frac{{{y2}-{y1}}}{{{x2}-{x1}}} = {m}, \text{{ then take }} -1/m.",
        )
    r = random.choice([3, 6, 9])
    vol = sp.Rational(4, 3) * sp.pi * (r ** 3)
    return GeneratedProblemResponse(
        problem_id=f"igcse3-sph-{random.randint(1000, 9999)}",
        module_id="igcse_3_geometry",
        module_label="IGCSE (0580) • Coordinate Geometry & Mensuration",
        title="Exact Volume of a Sphere",
        prompt_text=f"Calculate the exact volume (in terms of π) of a sphere of radius {r} cm:",
        prompt_latex=rf"V = \frac{{4}}{{3}} \pi ({r})^3",
        initial_work_latex=rf"\frac{{4}}{{3}} \pi \cdot {r**3}",
        target_latex=sp.latex(vol),
        topic_tag="geometry",
        hint_latex=rf"\text{{Compute }} \frac{{4}}{{3}} \times {r**3}\pi.",
    )


def _gen_igcse_4() -> GeneratedProblemResponse:
    variant = random.choice(["cosine_rule", "vector_mag"])
    if variant == "cosine_rule":
        b, c = random.choice([(5, 8), (6, 10), (7, 8), (3, 8)])
        a_sq = b**2 + c**2 - b * c
        target = sp.sqrt(a_sq)
        return GeneratedProblemResponse(
            problem_id=f"igcse4-cos-{random.randint(1000, 9999)}",
            module_id="igcse_4_trig_vectors",
            module_label="IGCSE (0580) • Trigonometry & 2D Vectors",
            title="Exact Side Length via Cosine Rule",
            prompt_text=f"In triangle ABC, b = {b}, c = {c}, and angle A = 60°. Find the exact length of side a:",
            prompt_latex=rf"a = \sqrt{{{b}^2 + {c}^2 - 2({b})({c})\cos(60^\circ)}}",
            initial_work_latex=rf"\sqrt{{{b**2} + {c**2} - {b*c}}}",
            target_latex=sp.latex(target),
            topic_tag="trigonometry",
            hint_latex=r"\text{Use } \cos(60^\circ) = \frac{1}{2}.",
        )
    vx, vy = random.choice([(3, -4), (-5, 12), (6, 8), (-8, 15)])
    mag = sp.sqrt(vx**2 + vy**2)
    return GeneratedProblemResponse(
        problem_id=f"igcse4-vec-{random.randint(1000, 9999)}",
        module_id="igcse_4_trig_vectors",
        module_label="IGCSE (0580) • Trigonometry & 2D Vectors",
        title="Magnitude of a 2D Column Vector",
        prompt_text=f"Find the magnitude of the vector v = ({vx}, {vy}):",
        prompt_latex=rf"|\mathbf{{v}}| = \left|\begin{{pmatrix}} {vx} \\ {vy} \end{{pmatrix}}\right|",
        initial_work_latex=rf"\sqrt{{({vx})^2 + ({vy})^2}}",
        target_latex=sp.latex(mag),
        topic_tag="vectors",
        hint_latex=rf"\text{{Evaluate }} \sqrt{{{vx**2} + {vy**2}}}.",
    )


def _gen_igcse_5() -> GeneratedProblemResponse:
    variant = random.choice(["without_replacement", "frequency_mean"])
    if variant == "without_replacement":
        red = random.choice([3, 4, 5])
        blue = random.choice([4, 5, 6])
        tot = red + blue
        prob = sp.Rational(red, tot) * sp.Rational(red - 1, tot - 1)
        return GeneratedProblemResponse(
            problem_id=f"igcse5-prb-{random.randint(1000, 9999)}",
            module_id="igcse_5_prob_stats",
            module_label="IGCSE (0580) • Probability & Statistics",
            title="Selection Without Replacement",
            prompt_text=f"A bag has {red} red and {blue} blue counters. Two are picked at random without replacement. Find P(both red):",
            prompt_latex=rf"P(\text{{RR}}) = \frac{{{red}}}{{{tot}}} \times \frac{{{red - 1}}}{{{tot - 1}}}",
            initial_work_latex=rf"\frac{{{red}}}{{{tot}}} \times \frac{{{red - 1}}}{{{tot - 1}}}",
            target_latex=sp.latex(prob),
            topic_tag="statistics",
            hint_latex=r"\text{After picking one red counter, both red count and total decrease by 1.}",
        )
    vals = random.choice([[4, 6, 8, 10, 12], [5, 7, 9, 13, 16], [2, 5, 8, 11, 14]])
    mean = sp.Rational(sum(vals), len(vals))
    return GeneratedProblemResponse(
        problem_id=f"igcse5-avg-{random.randint(1000, 9999)}",
        module_id="igcse_5_prob_stats",
        module_label="IGCSE (0580) • Probability & Statistics",
        title="Arithmetic Mean of Dataset",
        prompt_text=f"Find the exact mean of the dataset {', '.join(map(str, vals))}:",
        prompt_latex=rf"\bar{{x}} = \frac{{{' + '.join(map(str, vals))}}}{{{len(vals)}}}",
        initial_work_latex=rf"\frac{{{sum(vals)}}}{{{len(vals)}}}",
        target_latex=sp.latex(mean),
        topic_tag="statistics",
        hint_latex=rf"\text{{Sum the {len(vals)} values and divide by {len(vals)}.}}",
    )


def _gen_alevel_p1() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["complete_square", "tangent_gradient", "definite_integral"])
    if variant == "complete_square":
        a = random.choice([1, 2, 3])
        h = random.choice([-3, -2, 2, 3])
        k = random.choice([-5, -1, 4, 7])
        expr = sp.expand(a * (x - h) ** 2 + k)
        return GeneratedProblemResponse(
            problem_id=f"alp1-csq-{random.randint(1000, 9999)}",
            module_id="alevel_p1_pure",
            module_label="A Level (9709) • Pure Mathematics 1",
            title="Completing the Square (9709/P1)",
            prompt_text="Express in completed square form a(x - h)² + k:",
            prompt_latex=sp.latex(expr),
            initial_work_latex=sp.latex(expr),
            target_latex=sp.latex(a * (x - h) ** 2 + k),
            topic_tag="algebra",
            hint_latex=rf"\text{{Factor out }} {a} \text{{ from the }} x^2 \text{{ and }} x \text{{ terms first.}}",
        )
    if variant == "tangent_gradient":
        c = random.choice([2, 3, 4])
        x0 = random.choice([1, 2, 3])
        f = c * x**3 - 4 * x + 1
        grad = sp.diff(f, x).subs(x, x0)
        return GeneratedProblemResponse(
            problem_id=f"alp1-tan-{random.randint(1000, 9999)}",
            module_id="alevel_p1_pure",
            module_label="A Level (9709) • Pure Mathematics 1",
            title="Gradient of Curve at a Point (9709/P1)",
            prompt_text=f"Find the gradient of y = {sp.latex(f)} at x = {x0}:",
            prompt_latex=rf"\left.\frac{{dy}}{{dx}}\right|_{{x={x0}}} \text{{ for }} y = {sp.latex(f)}",
            initial_work_latex=rf"\frac{{d}}{{dx}}\left({sp.latex(f)}\right)",
            target_latex=sp.latex(grad),
            topic_tag="calculus",
            hint_latex=rf"\text{{Differentiate term-by-term and substitute }} x = {x0}.",
        )
    a = random.choice([1, 2])
    b = a + random.choice([1, 2])
    integrand = 3 * x**2 + 2 * x
    val = sp.integrate(integrand, (x, a, b))
    return GeneratedProblemResponse(
        problem_id=f"alp1-int-{random.randint(1000, 9999)}",
        module_id="alevel_p1_pure",
        module_label="A Level (9709) • Pure Mathematics 1",
        title="Definite Integral Evaluation (9709/P1)",
        prompt_text=f"Evaluate the definite integral from x = {a} to x = {b}:",
        prompt_latex=rf"\int_{{{a}}}^{{{b}}} ({sp.latex(integrand)})\,dx",
        initial_work_latex=rf"\left[x^3 + x^2\right]_{{{a}}}^{{{b}}}",
        target_latex=sp.latex(val),
        topic_tag="calculus",
        hint_latex=rf"\text{{Evaluate }} F({b}) - F({a}) \text{{ where }} F(x) = x^3 + x^2.",
    )


def _gen_alevel_p3() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["partial_fractions", "by_parts", "complex_modulus"])
    if variant == "partial_fractions":
        a, b = random.choice([(1, 3), (2, 5), (1, 4)])
        num = (a + b) * x + (2 * a + b)
        pf = sp.apart(num / ((x + 1) * (x + 2)), x)
        return GeneratedProblemResponse(
            problem_id=f"alp3-pf-{random.randint(1000, 9999)}",
            module_id="alevel_p3_pure",
            module_label="A Level (9709) • Pure Mathematics 3",
            title="Partial Fractions Decomposition (9709/P3)",
            prompt_text="Express in partial fractions:",
            prompt_latex=rf"\frac{{{sp.latex(num)}}}{{(x+1)(x+2)}}",
            initial_work_latex=rf"\frac{{A}}{{x+1}} + \frac{{B}}{{x+2}}",
            target_latex=sp.latex(pf),
            topic_tag="algebra",
            hint_latex=r"\text{Substitute } x = -1 \text{ and } x = -2 \text{ into the numerator identity.}",
        )
    if variant == "by_parts":
        k = random.choice([2, 3, 4])
        integrand = x * sp.exp(k * x)
        res = sp.integrate(integrand, x)
        return GeneratedProblemResponse(
            problem_id=f"alp3-ibp-{random.randint(1000, 9999)}",
            module_id="alevel_p3_pure",
            module_label="A Level (9709) • Pure Mathematics 3",
            title="Integration by Parts (9709/P3)",
            prompt_text="Find the indefinite integral (omit + C):",
            prompt_latex=rf"\int x e^{{{k}x}}\,dx",
            initial_work_latex=rf"\frac{{x}}{{{k}}}e^{{{k}x}} - \int \frac{{1}}{{{k}}}e^{{{k}x}}\,dx",
            target_latex=sp.latex(res),
            topic_tag="calculus",
            require_constant_of_integration=True,
            hint_latex=rf"\text{{Set }} u = x \text{{ and }} \frac{{dv}}{{dx}} = e^{{{k}x}}.",
        )
    re_p, im_p = random.choice([(3, 4), (5, -12), (8, 6), (-6, 8)])
    mod_val = sp.sqrt(re_p**2 + im_p**2)
    z_str = f"{re_p} {'+' if im_p >= 0 else '-'} {abs(im_p)}i"
    return GeneratedProblemResponse(
        problem_id=f"alp3-cpx-{random.randint(1000, 9999)}",
        module_id="alevel_p3_pure",
        module_label="A Level (9709) • Pure Mathematics 3",
        title="Modulus of a Complex Number (9709/P3)",
        prompt_text=f"Find the modulus |z| of z = {z_str}:",
        prompt_latex=rf"|{z_str}|",
        initial_work_latex=rf"\sqrt{{({re_p})^2 + ({im_p})^2}}",
        target_latex=sp.latex(mod_val),
        topic_tag="complex",
        hint_latex=rf"\text{{Compute }} \sqrt{{{re_p**2} + {im_p**2}}}.",
    )


def _gen_alevel_m1() -> GeneratedProblemResponse:
    variant = random.choice(["suvat_dist", "newton_second", "momentum_impact"])
    if variant == "suvat_dist":
        u = random.choice([4, 6, 8, 10])
        a = random.choice([2, 3, 4])
        t = random.choice([3, 4, 5])
        s = sp.Rational(u * t, 1) + sp.Rational(1, 2) * a * (t ** 2)
        return GeneratedProblemResponse(
            problem_id=f"alm1-suv-{random.randint(1000, 9999)}",
            module_id="alevel_m1_mechanics",
            module_label="A Level (9709) • Mechanics (Paper 4)",
            title="Constant Acceleration Displacement (9709/M1)",
            prompt_text=f"A particle moves in a straight line with u = {u} m/s, constant acceleration a = {a} m/s² for t = {t} s. Find displacement s:",
            prompt_latex=rf"s = ({u})({t}) + \frac{{1}}{{2}}({a})({t})^2",
            initial_work_latex=rf"{u*t} + \frac{{1}}{{2}}({a})({t**2})",
            target_latex=sp.latex(s),
            topic_tag="algebra",
            hint_latex=r"\text{Apply } s = ut + \frac{1}{2}at^2.",
        )
    if variant == "newton_second":
        m = random.choice([4, 5, 8, 10])
        f_drive = random.choice([30, 40, 50])
        f_res = random.choice([6, 10, 14])
        acc = sp.Rational(f_drive - f_res, m)
        return GeneratedProblemResponse(
            problem_id=f"alm1-n2l-{random.randint(1000, 9999)}",
            module_id="alevel_m1_mechanics",
            module_label="A Level (9709) • Mechanics (Paper 4)",
            title="Newton's Second Law Acceleration (9709/M1)",
            prompt_text=f"A block of mass {m} kg is pulled by {f_drive} N against {f_res} N resistance. Find its acceleration in m/s²:",
            prompt_latex=rf"a = \frac{{{f_drive} - {f_res}}}{{{m}}}",
            initial_work_latex=rf"\frac{{{f_drive - f_res}}}{{{m}}}",
            target_latex=sp.latex(acc),
            topic_tag="algebra",
            hint_latex=r"\text{Resolve horizontally: } F_{\text{net}} = ma.",
        )
    m1, u1 = random.choice([(3, 6), (4, 5), (2, 9)])
    m2 = random.choice([1, 2, 3])
    v_common = sp.Rational(m1 * u1, m1 + m2)
    return GeneratedProblemResponse(
        problem_id=f"alm1-mom-{random.randint(1000, 9999)}",
        module_id="alevel_m1_mechanics",
        module_label="A Level (9709) • Mechanics (Paper 4)",
        title="Coalescing Conservation of Momentum (9709/M1)",
        prompt_text=f"A {m1} kg particle moving at {u1} m/s coalesces with a stationary {m2} kg particle. Find their common speed:",
        prompt_latex=rf"v = \frac{{{m1} \times {u1}}}{{{m1} + {m2}}}",
        initial_work_latex=rf"\frac{{{m1 * u1}}}{{{m1 + m2}}}",
        target_latex=sp.latex(v_common),
        topic_tag="algebra",
        hint_latex=r"\text{Equate initial momentum } m_1 u_1 \text{ to combined momentum } (m_1 + m_2)v.",
    )


def _gen_alevel_s1() -> GeneratedProblemResponse:
    variant = random.choice(["combinations", "binomial_exact", "geometric_expected"])
    if variant == "combinations":
        n = random.choice([7, 8, 9, 10])
        r = random.choice([3, 4])
        ways = sp.binomial(n, r)
        return GeneratedProblemResponse(
            problem_id=f"als1-cmb-{random.randint(1000, 9999)}",
            module_id="alevel_s1_stats",
            module_label="A Level (9709) • Statistics 1 (Paper 5)",
            title="Committee Selection Combinations (9709/S1)",
            prompt_text=f"How many ways can a committee of {r} students be chosen from {n} candidates?",
            prompt_latex=rf"\binom{{{n}}}{{{r}}} = \frac{{{n}!}}{{{r}!({n - r})!}}",
            initial_work_latex=rf"\frac{{{n}!}}{{{r}!({n - r})!}}",
            target_latex=sp.latex(ways),
            topic_tag="statistics",
            hint_latex=rf"\text{{Evaluate }} ^nC_r = \binom{{{n}}}{{{r}}}.",
        )
    if variant == "binomial_exact":
        n = random.choice([4, 5])
        k = random.choice([2, 3])
        p = sp.Rational(1, 3)
        prob = sp.binomial(n, k) * (p ** k) * ((1 - p) ** (n - k))
        return GeneratedProblemResponse(
            problem_id=f"als1-bin-{random.randint(1000, 9999)}",
            module_id="alevel_s1_stats",
            module_label="A Level (9709) • Statistics 1 (Paper 5)",
            title="Exact Binomial Probability (9709/S1)",
            prompt_text=f"For X ~ B({n}, 1/3), find the exact probability P(X = {k}):",
            prompt_latex=rf"P(X = {k}) = \binom{{{n}}}{{{k}}}\left(\frac{{1}}{{3}}\right)^{{{k}}}\left(\frac{{2}}{{3}}\right)^{{{n - k}}}",
            initial_work_latex=rf"\binom{{{n}}}{{{k}}}\left(\frac{{1}}{{3}}\right)^{{{k}}}\left(\frac{{2}}{{3}}\right)^{{{n - k}}}",
            target_latex=sp.latex(prob),
            topic_tag="statistics",
            hint_latex=r"\text{Use } P(X=k) = \binom{n}{k} p^k (1-p)^{n-k}.",
        )
    q_den = random.choice([4, 5, 6])
    exp_val = sp.Rational(q_den, 1)
    return GeneratedProblemResponse(
        problem_id=f"als1-geo-{random.randint(1000, 9999)}",
        module_id="alevel_s1_stats",
        module_label="A Level (9709) • Statistics 1 (Paper 5)",
        title="Expected Trials of Geometric Distribution (9709/S1)",
        prompt_text=f"For X ~ Geo(1/{q_den}), state the expected value E(X):",
        prompt_latex=rf"E(X) = \frac{{1}}{{1/{q_den}}}",
        initial_work_latex=rf"\frac{{1}}{{1/{q_den}}}",
        target_latex=sp.latex(exp_val),
        topic_tag="statistics",
        hint_latex=r"\text{For } X \sim \text{Geo}(p), \text{ } E(X) = \frac{1}{p}.",
    )


def _gen_alevel_s2() -> GeneratedProblemResponse:
    x = sp.Symbol("x")
    variant = random.choice(["linear_comb_var", "pdf_constant", "poisson_exact"])
    if variant == "linear_comb_var":
        vx, vy = random.choice([(4, 9), (5, 3), (6, 2)])
        a, b = random.choice([(2, 3), (3, 2), (2, 1)])
        var_res = (a ** 2) * vx + (b ** 2) * vy
        return GeneratedProblemResponse(
            problem_id=f"als2-var-{random.randint(1000, 9999)}",
            module_id="alevel_s2_stats",
            module_label="A Level (9709) • Statistics 2 (Paper 6)",
            title="Variance of Linear Combination (9709/S2)",
            prompt_text=f"Independent X and Y have Var(X) = {vx} and Var(Y) = {vy}. Find Var({a}X - {b}Y):",
            prompt_latex=rf"\text{{Var}}({a}X - {b}Y) = {a}^2({vx}) + {b}^2({vy})",
            initial_work_latex=rf"{a**2}({vx}) + {b**2}({vy})",
            target_latex=sp.latex(var_res),
            topic_tag="statistics",
            hint_latex=r"\text{For independent } X, Y: \text{ } \text{Var}(aX - bY) = a^2\text{Var}(X) + b^2\text{Var}(Y).",
        )
    if variant == "pdf_constant":
        upper = random.choice([2, 3, 4])
        integral_base = sp.integrate(x**2, (x, 0, upper))
        k_val = sp.Rational(1, integral_base)
        return GeneratedProblemResponse(
            problem_id=f"als2-pdf-{random.randint(1000, 9999)}",
            module_id="alevel_s2_stats",
            module_label="A Level (9709) • Statistics 2 (Paper 6)",
            title="Continuous PDF Normalising Constant (9709/S2)",
            prompt_text=f"A continuous RV X has pdf f(x) = kx² on [0, {upper}] and 0 elsewhere. Find the exact value of k:",
            prompt_latex=rf"\int_0^{{{upper}}} k x^2\,dx = 1",
            initial_work_latex=rf"k \left[\frac{{x^3}}{{3}}\right]_0^{{{upper}}} = 1",
            target_latex=sp.latex(k_val),
            topic_tag="calculus",
            hint_latex=rf"\text{{Integrate }} x^2 \text{{ from }} 0 \text{{ to }} {upper} \text{{ and set }} k \cdot I = 1.",
        )
    lam = random.choice([2, 3, 4])
    k = random.choice([1, 2])
    prob = (sp.Rational(lam, 1) ** k) * sp.exp(-lam) / sp.factorial(k)
    return GeneratedProblemResponse(
        problem_id=f"als2-poi-{random.randint(1000, 9999)}",
        module_id="alevel_s2_stats",
        module_label="A Level (9709) • Statistics 2 (Paper 6)",
        title="Exact Poisson Probability (9709/S2)",
        prompt_text=f"For X ~ Po({lam}), find the exact probability P(X = {k}):",
        prompt_latex=rf"P(X = {k}) = \frac{{{lam}^{{{k}}} e^{{-{lam}}}}}{{{k}!}}",
        initial_work_latex=rf"\frac{{{lam**k} e^{{-{lam}}}}}{{{sp.factorial(k)}}}",
        target_latex=sp.latex(prob),
        topic_tag="statistics",
        hint_latex=r"\text{Apply } P(X=k) = \frac{\lambda^k e^{-\lambda}}{k!}.",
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
    "igcse_1_number": _gen_igcse_1,
    "igcse_2_algebra": _gen_igcse_2,
    "igcse_3_geometry": _gen_igcse_3,
    "igcse_4_trig_vectors": _gen_igcse_4,
    "igcse_5_prob_stats": _gen_igcse_5,
    "alevel_p1_pure": _gen_alevel_p1,
    "alevel_p3_pure": _gen_alevel_p3,
    "alevel_m1_mechanics": _gen_alevel_m1,
    "alevel_s1_stats": _gen_alevel_s1,
    "alevel_s2_stats": _gen_alevel_s2,
}


@router.post("", response_model=GeneratedProblemResponse)
async def generate_problem(payload: GenerateProblemRequest, request: Request) -> GeneratedProblemResponse:
    return await request.app.state.workers.run("generate", payload, request)


def _generate_problem(payload: GenerateProblemRequest) -> GeneratedProblemResponse:
    """Generate a randomized pre-university or university problem."""
    token = _request_rng.set(_stdlib_random.Random(payload.seed) if payload.seed is not None else None)
    try:
        if payload.topic_id is not None:
            return GeneratedProblemResponse(**make_question(payload.module_id, payload.topic_id, payload.difficulty, random))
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
