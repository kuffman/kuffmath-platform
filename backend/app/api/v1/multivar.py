from __future__ import annotations
from typing import Literal
from fastapi import Request
from fastapi import APIRouter
from pydantic import BaseModel, Field
import sympy as sp

router = APIRouter(prefix="/multivar", tags=["University Multivariable Calculus"])

SurfaceId = Literal["paraboloid", "saddle", "gaussian", "wave"]


class MultivarAnalyzeRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    surface_id: SurfaceId = Field(default="paraboloid")
    x0: float = Field(default=0.75, ge=-3.0, le=3.0)
    y0: float = Field(default=0.5, ge=-3.0, le=3.0)


class MultivarAnalyzeResponse(BaseModel):
    surface_id: SurfaceId
    f_latex: str
    fx_latex: str
    fy_latex: str
    z0_latex: str
    z0_float: float
    grad_x_latex: str
    grad_y_latex: str
    grad_x_float: float
    grad_y_float: float
    grad_norm_float: float
    tangent_plane_latex: str
    hessian_latex: str
    hessian_det_float: float
    curvature_label: str


def _get_symbolic_surface(surface_id: SurfaceId, x: sp.Symbol, y: sp.Symbol) -> sp.Expr:
    if surface_id == "paraboloid":
        return sp.Rational(1, 3) * (x**2 + y**2) - 1
    if surface_id == "saddle":
        return sp.Rational(1, 3) * (x**2 - y**2)
    if surface_id == "gaussian":
        return 2 * sp.exp(-sp.Rational(1, 2) * (x**2 + y**2))
    return sp.sin(x) * sp.cos(y)


@router.post("/analyze", response_model=MultivarAnalyzeResponse)
async def analyze_multivar_surface(payload: MultivarAnalyzeRequest, request: Request) -> MultivarAnalyzeResponse:
    return await request.app.state.workers.run("surface", payload, request)


def _analyze_multivar_surface(payload: MultivarAnalyzeRequest) -> MultivarAnalyzeResponse:
    """Compute exact symbolic partials, gradient, tangent plane, and Hessian at (x0, y0)."""
    x, y = sp.symbols("x y", real=True)
    f_expr = _get_symbolic_surface(payload.surface_id, x, y)

    fx_expr = sp.diff(f_expr, x)
    fy_expr = sp.diff(f_expr, y)

    x0_sym = sp.nsimplify(payload.x0, rational=True)
    y0_sym = sp.nsimplify(payload.y0, rational=True)
    subs_pt = {x: x0_sym, y: y0_sym}

    z0_sym = sp.simplify(f_expr.subs(subs_pt))
    gx_sym = sp.simplify(fx_expr.subs(subs_pt))
    gy_sym = sp.simplify(fy_expr.subs(subs_pt))

    z0_flt = float(z0_sym.evalf())
    gx_flt = float(gx_sym.evalf())
    gy_flt = float(gy_sym.evalf())
    grad_norm = (gx_flt**2 + gy_flt**2) ** 0.5

    # Tangent plane: z = z0 + fx(x0,y0)*(x - x0) + fy(x0,y0)*(y - y0)
    plane_rhs = sp.simplify(z0_sym + gx_sym * (x - x0_sym) + gy_sym * (y - y0_sym))
    tangent_plane_ltx = rf"z = {sp.latex(plane_rhs)}"

    # Second-order Hessian matrix
    fxx = sp.diff(fx_expr, x)
    fxy = sp.diff(fx_expr, y)
    fyy = sp.diff(fy_expr, y)
    hessian_mat = sp.Matrix([[fxx, fxy], [fxy, fyy]])

    h_at_pt = hessian_mat.subs(subs_pt)
    det_h_flt = float(sp.simplify(h_at_pt.det()).evalf())
    fxx_flt = float(sp.simplify(fxx.subs(subs_pt)).evalf())

    if det_h_flt > 1e-4:
        if fxx_flt > 0:
            curvature_label = "Elliptic Bowl Up (D > 0, f_xx > 0)"
        else:
            curvature_label = "Elliptic Bowl Down (D > 0, f_xx < 0)"
    elif det_h_flt < -1e-4:
        curvature_label = "Hyperbolic Saddle Curvature (D < 0)"
    else:
        curvature_label = "Parabolic / Inflection Ridge (D ≈ 0)"

    return MultivarAnalyzeResponse(
        surface_id=payload.surface_id,
        f_latex=sp.latex(f_expr),
        fx_latex=sp.latex(fx_expr),
        fy_latex=sp.latex(fy_expr),
        z0_latex=sp.latex(z0_sym),
        z0_float=z0_flt,
        grad_x_latex=sp.latex(gx_sym),
        grad_y_latex=sp.latex(gy_sym),
        grad_x_float=gx_flt,
        grad_y_float=gy_flt,
        grad_norm_float=grad_norm,
        tangent_plane_latex=tangent_plane_ltx,
        hessian_latex=sp.latex(hessian_mat),
        hessian_det_float=det_h_flt,
        curvature_label=curvature_label,
    )
