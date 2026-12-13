from __future__ import annotations
from typing import Literal
from fastapi import Request
from fastapi import APIRouter
from pydantic import BaseModel, Field
import sympy as sp

router = APIRouter(prefix="/ode", tags=["University Differential Equations & Vector Fields"])

OdePresetId = Literal["exponential", "logistic", "circle", "isocline"]
VectorFieldId = Literal["vortex", "source", "saddle_field", "spiral"]


class OdeAnalyzeRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    ode_id: OdePresetId = Field(default="logistic")
    x0: float = Field(default=0.0, ge=-3.5, le=3.5)
    y0: float = Field(default=0.5, ge=-3.0, le=3.0)
    field_id: VectorFieldId = Field(default="vortex")


class OdeAnalyzeResponse(BaseModel):
    ode_id: OdePresetId
    ode_latex: str
    slope_at_ic: float | None = None
    general_solution_latex: str
    particular_solution_latex: str
    field_id: VectorFieldId
    field_latex: str
    divergence_latex: str
    divergence_at_pt: float
    curl_latex: str
    curl_at_pt: float
    field_classification: str


def _solve_ode_symbolic(
    ode_id: OdePresetId, x0_val: float, y0_val: float
) -> tuple[str, float | None, str, str]:
    x = sp.Symbol("x", real=True)
    y = sp.Function("y")(x)
    x0_sym = sp.nsimplify(x0_val, rational=True)
    y0_sym = sp.nsimplify(y0_val, rational=True)

    if ode_id == "exponential":
        rhs = sp.Rational(1, 2) * y
        ode_ltx = r"\frac{dy}{dx} = \frac{1}{2}y"
        slope = float((sp.Rational(1, 2) * y0_sym).evalf())
    elif ode_id == "logistic":
        rhs = y * (1 - y / 3)
        ode_ltx = r"\frac{dy}{dx} = y\left(1 - \frac{y}{3}\right)"
        slope = float((y0_sym * (1 - y0_sym / 3)).evalf())
    elif ode_id == "circle":
        rhs = -x / y
        ode_ltx = r"\frac{dy}{dx} = -\frac{x}{y}"
        slope = None if abs(y0_val) < 1e-6 else float((-x0_sym / y0_sym).evalf())
    else:
        rhs = x - y
        ode_ltx = r"\frac{dy}{dx} = x - y"
        slope = float((x0_sym - y0_sym).evalf())

    eq = sp.Eq(sp.diff(y, x), rhs)

    try:
        gen_sol = sp.dsolve(eq, y)
        gen_ltx = sp.latex(gen_sol)
    except Exception:
        gen_ltx = r"\text{Implicit family}"

    try:
        if ode_id == "circle" and abs(y0_val) < 1e-6:
            part_ltx = r"\text{Vertical tangent at } y_0 = 0"
        else:
            part_sol = sp.dsolve(eq, y, ics={y.subs(x, x0_sym): y0_sym})
            if isinstance(part_sol, list):
                part_sol = part_sol[0]
            part_ltx = sp.latex(part_sol)
    except Exception:
        part_ltx = r"\text{Singular initial condition}"

    return ode_ltx, slope, gen_ltx, part_ltx


def _analyze_vector_field(
    field_id: VectorFieldId, x0_val: float, y0_val: float
) -> tuple[str, str, float, str, float, str]:
    x, y = sp.symbols("x y", real=True)
    x0_sym = sp.nsimplify(x0_val, rational=True)
    y0_sym = sp.nsimplify(y0_val, rational=True)

    if field_id == "vortex":
        P, Q = -y, x
    elif field_id == "source":
        P, Q = x, y
    elif field_id == "saddle_field":
        P, Q = x, -y
    else:
        P, Q = x - y, x + y

    div_expr = sp.simplify(sp.diff(P, x) + sp.diff(Q, y))
    curl_expr = sp.simplify(sp.diff(Q, x) - sp.diff(P, y))

    div_pt = float(div_expr.subs({x: x0_sym, y: y0_sym}).evalf())
    curl_pt = float(curl_expr.subs({x: x0_sym, y: y0_sym}).evalf())

    if abs(div_pt) < 1e-6 and abs(curl_pt) > 1e-6:
        cls_label = "Incompressible Rotational Flow (div F = 0, curl F ≠ 0)"
    elif abs(curl_pt) < 1e-6 and abs(div_pt) > 1e-6:
        cls_label = "Irrotational Source/Sink (div F ≠ 0, curl F = 0)"
    elif abs(div_pt) < 1e-6 and abs(curl_pt) < 1e-6:
        cls_label = "Harmonic / Divergence- & Curl-Free (div F = 0, curl F = 0)"
    else:
        cls_label = "Compressible Vortex / Spiral (div F ≠ 0, curl F ≠ 0)"

    field_ltx = rf"\mathbf{{F}}(x, y) = \langle {sp.latex(P)},\; {sp.latex(Q)} \rangle"
    return (
        field_ltx,
        sp.latex(div_expr),
        div_pt,
        sp.latex(curl_expr),
        curl_pt,
        cls_label,
    )


@router.post("/analyze", response_model=OdeAnalyzeResponse)
async def analyze_ode_and_field(payload: OdeAnalyzeRequest, request: Request) -> OdeAnalyzeResponse:
    return await request.app.state.workers.run("ode", payload, request)


def _analyze_ode_and_field(payload: OdeAnalyzeRequest) -> OdeAnalyzeResponse:
    """Solve first-order ODEs via SymPy dsolve and compute 2D vector field divergence/curl."""
    ode_ltx, slope, gen_ltx, part_ltx = _solve_ode_symbolic(
        payload.ode_id, payload.x0, payload.y0
    )
    field_ltx, div_ltx, div_pt, curl_ltx, curl_pt, cls_label = _analyze_vector_field(
        payload.field_id, payload.x0, payload.y0
    )

    return OdeAnalyzeResponse(
        ode_id=payload.ode_id,
        ode_latex=ode_ltx,
        slope_at_ic=slope,
        general_solution_latex=gen_ltx,
        particular_solution_latex=part_ltx,
        field_id=payload.field_id,
        field_latex=field_ltx,
        divergence_latex=div_ltx,
        divergence_at_pt=div_pt,
        curl_latex=curl_ltx,
        curl_at_pt=curl_pt,
        field_classification=cls_label,
    )
