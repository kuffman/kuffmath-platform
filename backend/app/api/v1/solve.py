from __future__ import annotations

import hashlib
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field
import sympy as sp
from sympy.integrals.manualintegrate import integral_steps

from app.cas.parser import MathParseError, safe_parse_latex

router = APIRouter(prefix="/solve", tags=["Free-Form CAS Solver"])

SolveOperationId = Literal[
    "solve",
    "differentiate",
    "integrate",
    "limit",
    "simplify",
    "factor",
    "expand",
]
DomainId = Literal["real", "complex"]


class CustomSolveRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    expression_latex: str = Field(..., min_length=1, max_length=600)
    operation: SolveOperationId = Field(default="solve")
    variable: str = Field(default="x", pattern=r"^[a-zA-Z]$")
    domain: DomainId = Field(default="real")
    # Optional bounds / limit target
    lower_bound_latex: str | None = Field(default=None, max_length=120)
    upper_bound_latex: str | None = Field(default=None, max_length=120)
    limit_point_latex: str | None = Field(default="0", max_length=120)
    limit_direction: Literal["+-", "+", "-"] = Field(default="+-")
    derivative_order: int = Field(default=1, ge=1, le=5)


class DerivationStepItem(BaseModel):
    step_number: int
    rule_label: str
    explanation: str
    expression_latex: str


class CustomSolveResponse(BaseModel):
    status: Literal["solved", "syntax_error", "unsolvable"]
    operation: SolveOperationId
    input_latex: str
    parsed_latex: str | None = None
    result_latex: str | None = None
    exact_solutions_latex: list[str] = Field(default_factory=list)
    numeric_approximations: list[str] = Field(default_factory=list)
    steps: list[DerivationStepItem] = Field(default_factory=list)
    message: str


def _collect_integral_steps(rule, steps: list[DerivationStepItem], sym: sp.Symbol) -> None:
    """Walk SymPy manualintegrate rule tree into readable mathematical steps."""
    if rule is None:
        return
    cls_name = type(rule).__name__
    integrand_ltx = sp.latex(rule.integrand) if hasattr(rule, "integrand") else ""

    if cls_name == "ConstantRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Constant Rule",
                explanation=f"Integrate constant {sp.latex(rule.constant)} with respect to {sym}.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym} = {sp.latex(rule.constant * sym)}",
            )
        )
    elif cls_name == "PowerRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Power Rule",
                explanation=r"Apply $\int u^n\,du = \frac{u^{n+1}}{n+1}$ for $n \neq -1$.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym}",
            )
        )
    elif cls_name == "ReciprocalRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Logarithmic Reciprocal Rule",
                explanation=r"Apply $\int \frac{1}{u}\,du = \ln|u|$.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym} = \ln\left|{sp.latex(rule.base)}\right|",
            )
        )
    elif cls_name == "ExpRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Exponential Rule",
                explanation="Integrate exponential term.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym}",
            )
        )
    elif cls_name in ("SinRule", "CosRule", "Sec2Rule", "Csc2Rule"):
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Standard Trigonometric Antiderivative",
                explanation=f"Apply standard trigonometric antiderivative ({cls_name.replace('Rule', '')}).",
                expression_latex=rf"\int {integrand_ltx}\,d{sym}",
            )
        )
    elif cls_name == "PartsRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Integration by Parts",
                explanation=rf"Choose $u = {sp.latex(rule.u)}$ and $dv = {sp.latex(rule.dv)}\,d{sym}$, using $\int u\,dv = uv - \int v\,du$.",
                expression_latex=rf"u = {sp.latex(rule.u)}, \quad dv = {sp.latex(rule.dv)}\,d{sym}",
            )
        )
        if hasattr(rule, "v_step"):
            _collect_integral_steps(rule.v_step, steps, sym)
        if hasattr(rule, "second_step"):
            _collect_integral_steps(rule.second_step, steps, sym)
    elif cls_name == "URule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="u-Substitution",
                explanation=rf"Substitute $u = {sp.latex(rule.u_func)}$ so $du = {sp.latex(sp.diff(rule.u_func, sym))}\,d{sym}$.",
                expression_latex=rf"u = {sp.latex(rule.u_func)}",
            )
        )
        if hasattr(rule, "substep"):
            _collect_integral_steps(rule.substep, steps, sym)
    elif cls_name == "AddRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Linearity of Integration",
                explanation="Split integral term-by-term across sums/differences.",
                expression_latex=rf"\int \left({integrand_ltx}\right)d{sym}",
            )
        )
        for sub in getattr(rule, "substeps", []):
            _collect_integral_steps(sub, steps, sym)
    elif cls_name == "ConstantTimesRule":
        if hasattr(rule, "substep"):
            _collect_integral_steps(rule.substep, steps, sym)


def _solve_custom_expression(payload: CustomSolveRequest) -> CustomSolveResponse:
    var_sym = sp.Symbol(payload.variable, real=(payload.domain == "real"))

    try:
        parsed = safe_parse_latex(payload.expression_latex)
    except MathParseError:
        return CustomSolveResponse(
            status="syntax_error",
            operation=payload.operation,
            input_latex=payload.expression_latex,
            message="Could not parse LaTeX input. Check matching parentheses, braces, and operators.",
        )

    sym_map = {
        s: var_sym
        for s in parsed.free_symbols
        if isinstance(s, sp.Symbol) and s.name == payload.variable and s != var_sym
    }
    if sym_map:
        parsed = parsed.subs(sym_map)
    parsed_ltx = sp.latex(parsed)
    steps: list[DerivationStepItem] = []

    if payload.operation == "solve":
        if isinstance(parsed, sp.Equality):
            eq_expr = sp.simplify(parsed.lhs - parsed.rhs)
            steps.append(
                DerivationStepItem(
                    step_number=1,
                    rule_label="Standard Form",
                    explanation="Rewrite equation with zero on the right-hand side.",
                    expression_latex=rf"{sp.latex(eq_expr)} = 0",
                )
            )
        else:
            eq_expr = parsed
            steps.append(
                DerivationStepItem(
                    step_number=1,
                    rule_label="Implicit Zero Equation",
                    explanation=f"Set expression equal to zero and solve for {payload.variable}.",
                    expression_latex=rf"{sp.latex(eq_expr)} = 0",
                )
            )

        factored = sp.factor(eq_expr)
        if factored != eq_expr:
            steps.append(
                DerivationStepItem(
                    step_number=len(steps) + 1,
                    rule_label="Factorization",
                    explanation="Factor the algebraic expression over the target domain.",
                    expression_latex=rf"{sp.latex(factored)} = 0",
                )
            )

        dom = sp.S.Reals if payload.domain == "real" else sp.S.Complexes
        sol_set = sp.solveset(eq_expr, var_sym, domain=dom)

        if isinstance(sol_set, sp.FiniteSet):
            ordered_sols = sorted(list(sol_set), key=lambda s: str(s))
            exact_ltx = [rf"{payload.variable} = {sp.latex(s)}" for s in ordered_sols]
            approx_list: list[str] = []
            for s in ordered_sols:
                try:
                    val = complex(s.evalf(6))
                    if abs(val.imag) < 1e-9:
                        approx_list.append(f"{payload.variable} ≈ {val.real:.6g}")
                    else:
                        approx_list.append(f"{payload.variable} ≈ {val.real:.4g} + {val.imag:.4g}i")
                except Exception:
                    pass

            res_ltx = (
                r"\text{No solution in }" + (r"\mathbb{R}" if payload.domain == "real" else r"\mathbb{C}")
                if not ordered_sols
                else r", \quad ".join(exact_ltx)
            )
            steps.append(
                DerivationStepItem(
                    step_number=len(steps) + 1,
                    rule_label="Solution Set",
                    explanation=f"Exact roots in {'ℝ' if payload.domain == 'real' else 'ℂ'}.",
                    expression_latex=res_ltx,
                )
            )
            return CustomSolveResponse(
                status="solved",
                operation="solve",
                input_latex=payload.expression_latex,
                parsed_latex=parsed_ltx,
                result_latex=res_ltx,
                exact_solutions_latex=exact_ltx,
                numeric_approximations=approx_list,
                steps=steps,
                message=f"Found {len(ordered_sols)} exact solution(s) in {'ℝ' if payload.domain == 'real' else 'ℂ'}.",
            )

        res_ltx = rf"{payload.variable} \in {sp.latex(sol_set)}"
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Symbolic Solution Set",
                explanation="Express general solution set symbolically.",
                expression_latex=res_ltx,
            )
        )
        return CustomSolveResponse(
            status="solved",
            operation="solve",
            input_latex=payload.expression_latex,
            parsed_latex=parsed_ltx,
            result_latex=res_ltx,
            exact_solutions_latex=[res_ltx],
            steps=steps,
            message="Resolved symbolic solution set.",
        )

    # For calculus / algebra operations, extract RHS if user entered y = f(x)
    expr = parsed.rhs if isinstance(parsed, sp.Equality) else parsed

    if payload.operation == "differentiate":
        current = expr
        for k in range(1, payload.derivative_order + 1):
            nxt = sp.simplify(sp.diff(current, var_sym))
            op_prefix = (
                rf"\frac{{d}}{{d{payload.variable}}}"
                if k == 1
                else rf"\frac{{d^{k}}}{{d{payload.variable}^{k}}}"
            )
            steps.append(
                DerivationStepItem(
                    step_number=k,
                    rule_label=f"Order-{k} Derivative",
                    explanation=f"Differentiate with respect to {payload.variable} and simplify.",
                    expression_latex=rf"{op_prefix}\left[{sp.latex(expr)}\right] = {sp.latex(nxt)}",
                )
            )
            current = nxt

        return CustomSolveResponse(
            status="solved",
            operation="differentiate",
            input_latex=payload.expression_latex,
            parsed_latex=parsed_ltx,
            result_latex=sp.latex(current),
            steps=steps,
            message=f"Computed order-{payload.derivative_order} derivative with respect to {payload.variable}.",
        )

    if payload.operation == "integrate":
        try:
            rule_tree = integral_steps(expr, var_sym)
            _collect_integral_steps(rule_tree, steps, var_sym)
        except Exception:
            pass

        antideriv = sp.integrate(expr, var_sym)
        has_lower = bool(payload.lower_bound_latex and payload.lower_bound_latex.strip())
        has_upper = bool(payload.upper_bound_latex and payload.upper_bound_latex.strip())

        if has_lower and has_upper:
            try:
                a_sym = safe_parse_latex(payload.lower_bound_latex or "0")
                b_sym = safe_parse_latex(payload.upper_bound_latex or "1")
            except MathParseError:
                return CustomSolveResponse(
                    status="syntax_error",
                    operation="integrate",
                    input_latex=payload.expression_latex,
                    parsed_latex=parsed_ltx,
                    message="Could not parse definite integral bounds.",
                )
            definite_val = sp.simplify(sp.integrate(expr, (var_sym, a_sym, b_sym)))
            steps.append(
                DerivationStepItem(
                    step_number=len(steps) + 1,
                    rule_label="Fundamental Theorem of Calculus",
                    explanation=f"Evaluate antiderivative from {sp.latex(a_sym)} to {sp.latex(b_sym)}.",
                    expression_latex=(
                        rf"\Big[{sp.latex(antideriv)}\Big]_{{{sp.latex(a_sym)}}}^{{{sp.latex(b_sym)}}} = "
                        rf"{sp.latex(definite_val)}"
                    ),
                )
            )
            approx: list[str] = []
            try:
                approx.append(f"≈ {float(definite_val.evalf(8)):.6g}")
            except Exception:
                pass
            return CustomSolveResponse(
                status="solved",
                operation="integrate",
                input_latex=payload.expression_latex,
                parsed_latex=parsed_ltx,
                result_latex=sp.latex(definite_val),
                numeric_approximations=approx,
                steps=steps,
                message="Evaluated definite integral.",
            )

        res_ltx = rf"{sp.latex(antideriv)} + C"
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Indefinite Antiderivative",
                explanation="Append arbitrary constant of integration C.",
                expression_latex=rf"\int {sp.latex(expr)}\,d{payload.variable} = {res_ltx}",
            )
        )
        return CustomSolveResponse(
            status="solved",
            operation="integrate",
            input_latex=payload.expression_latex,
            parsed_latex=parsed_ltx,
            result_latex=res_ltx,
            steps=steps,
            message="Computed symbolic antiderivative (+ C).",
        )

    if payload.operation == "limit":
        pt_raw = (payload.limit_point_latex or "0").strip()
        try:
            if pt_raw in (r"\infty", "oo", "inf", "+oo"):
                pt_sym = sp.oo
            elif pt_raw in (r"-\infty", "-oo", "-inf"):
                pt_sym = -sp.oo
            else:
                pt_sym = safe_parse_latex(pt_raw)
        except MathParseError:
            return CustomSolveResponse(
                status="syntax_error",
                operation="limit",
                input_latex=payload.expression_latex,
                parsed_latex=parsed_ltx,
                message="Could not parse limit approach point.",
            )

        lim_val = sp.limit(expr, var_sym, pt_sym, dir=payload.limit_direction)
        dir_suffix = "" if payload.limit_direction == "+-" else f"^{{{payload.limit_direction}}}"
        res_ltx = sp.latex(lim_val)
        steps.append(
            DerivationStepItem(
                step_number=1,
                rule_label="Symbolic Limit Evaluation",
                explanation=f"Evaluate limit as {payload.variable} → {sp.latex(pt_sym)}.",
                expression_latex=(
                    rf"\lim_{{{payload.variable} \to {sp.latex(pt_sym)}{dir_suffix}}} "
                    rf"\left({sp.latex(expr)}\right) = {res_ltx}"
                ),
            )
        )
        return CustomSolveResponse(
            status="solved",
            operation="limit",
            input_latex=payload.expression_latex,
            parsed_latex=parsed_ltx,
            result_latex=res_ltx,
            steps=steps,
            message="Evaluated symbolic limit.",
        )

    if payload.operation == "factor":
        transformed = sp.factor(expr)
        label = "Algebraic Factorization"
    elif payload.operation == "expand":
        transformed = sp.expand(expr)
        label = "Algebraic Expansion"
    else:
        transformed = sp.simplify(expr)
        label = "Canonical Simplification"

    res_ltx = sp.latex(transformed)
    steps.append(
        DerivationStepItem(
            step_number=1,
            rule_label=label,
            explanation=f"Apply {label.lower()} symbolically.",
            expression_latex=rf"{sp.latex(expr)} = {res_ltx}",
        )
    )
    return CustomSolveResponse(
        status="solved",
        operation=payload.operation,
        input_latex=payload.expression_latex,
        parsed_latex=parsed_ltx,
        result_latex=res_ltx,
        steps=steps,
        message=f"Completed {label.lower()}.",
    )


@router.post("", response_model=CustomSolveResponse)
async def solve_custom(
    payload: CustomSolveRequest, request: Request
) -> CustomSolveResponse:
    return await request.app.state.workers.run("solve", payload, request)
