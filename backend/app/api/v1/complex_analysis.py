from __future__ import annotations

import cmath
import math
from fractions import Fraction
from typing import Literal

import sympy as sp
from fastapi import Request
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

ConformalMapId = Literal[
    "quadratic",
    "exponential",
    "mobius_cayley",
    "joukowsky",
    "inversion",
    "non_holomorphic",
]

ContourPresetId = Literal[
    "simple_poles_unit",
    "double_pole",
    "trig_singularity",
    "rational_pair",
]


class ComplexAnalyzeRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    map_id: ConformalMapId = "quadratic"
    x0: float = Field(default=0.8, ge=-3.0, le=3.0)
    y0: float = Field(default=0.6, ge=-3.0, le=3.0)
    grid_radius: float = Field(default=0.7, ge=0.2, le=1.8)
    contour_id: ContourPresetId = "simple_poles_unit"
    contour_x: float = Field(default=0.0, ge=-3.5, le=3.5)
    contour_y: float = Field(default=0.5, ge=-3.5, le=3.5)
    contour_r: float = Field(default=1.2, ge=0.2, le=4.0)


class GridCurve(BaseModel):
    family: Literal["horizontal", "vertical"]
    level: float
    z_points: list[list[float]]
    w_points: list[list[float]]


class ConformalResult(BaseModel):
    map_id: ConformalMapId
    title: str
    f_latex: str
    u_latex: str
    v_latex: str
    ux_latex: str
    uy_latex: str
    vx_latex: str
    vy_latex: str
    is_holomorphic: bool
    cr_verdict: str
    derivative_latex: str
    z0: list[float]
    point_status: Literal["regular", "critical", "singular", "non_holomorphic", "numeric_limit"]
    plot_clipped: bool
    w0: list[float] | None
    f_prime_val: list[float] | None
    magnification: float | None
    rotation_deg: float | None
    curves: list[GridCurve]


class PoleInfo(BaseModel):
    label: str
    x: float
    y: float
    order: int
    residue_latex: str
    residue_re: float
    residue_im: float
    position: Literal["inside", "outside", "on_contour", "near_contour"]
    inside_contour: bool | None


class ContourResult(BaseModel):
    contour_id: ContourPresetId
    title: str
    integrand_latex: str
    contour_x: float
    contour_y: float
    contour_r: float
    poles: list[PoleInfo]
    integral_status: Literal["defined", "undefined", "indeterminate"]
    integral_latex: str | None
    integral_re: float | None
    integral_im: float | None
    enclosed_count: int


class ComplexAnalyzeResponse(BaseModel):
    conformal: ConformalResult
    contour: ContourResult


PLOT_LIMIT = 25.0
BOUNDARY_TOLERANCE = 1e-9
MAP_POLES = {"inversion": 0j, "joukowsky": 0j, "mobius_cayley": -1j}


def _eval_map_numeric(map_id: ConformalMapId, z: complex) -> complex | None:
    """Evaluate the mathematical point independently of the plot window."""
    if z == MAP_POLES.get(map_id):
        return None
    try:
        if map_id == "quadratic":
            w = z ** 2
        elif map_id == "exponential":
            w = cmath.exp(z)
        elif map_id == "mobius_cayley":
            w = (z - 1j) / (z + 1j)
        elif map_id == "joukowsky":
            w = z + 1 / z
        elif map_id == "inversion":
            w = 1 / z
        else:
            w = z.conjugate() + 0.5 * z
        return w if cmath.isfinite(w) else None
    except ArithmeticError:
        return None


def _derivative(map_id: ConformalMapId, z: complex) -> complex | None:
    if z == MAP_POLES.get(map_id) or map_id == "non_holomorphic":
        return None
    try:
        if map_id == "quadratic":
            value = 2 * z
        elif map_id == "exponential":
            value = cmath.exp(z)
        elif map_id == "mobius_cayley":
            value = 2j / (z + 1j) ** 2
        elif map_id == "joukowsky":
            value = 1 - 1 / z**2
        else:
            value = -1 / z**2
        return value if cmath.isfinite(value) and math.isfinite(abs(value)) else None
    except ArithmeticError:
        return None


def _compute_conformal(
    map_id: ConformalMapId,
    x0: float,
    y0: float,
    grid_radius: float,
) -> ConformalResult:
    x, y = sp.symbols("x y", real=True)
    z_sym = x + sp.I * y

    if map_id == "quadratic":
        title = "Complex Square Map (Angle-Doubling)"
        f_latex = r"f(z) = z^2"
        expr = sp.expand(z_sym ** 2)
        u_expr = sp.re(expr)
        v_expr = sp.im(expr)
        deriv_latex = r"f'(z) = 2z"
    elif map_id == "exponential":
        title = "Complex Exponential Map"
        f_latex = r"f(z) = e^z"
        u_expr = sp.exp(x) * sp.cos(y)
        v_expr = sp.exp(x) * sp.sin(y)
        deriv_latex = r"f'(z) = e^z"
    elif map_id == "mobius_cayley":
        title = "Cayley Möbius Transform (Upper Half-Plane → Disk)"
        f_latex = r"f(z) = \frac{z - i}{z + i}"
        expr = sp.simplify((z_sym - sp.I) / (z_sym + sp.I))
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = \frac{2i}{(z + i)^2}"
    elif map_id == "joukowsky":
        title = "Joukowsky Aerodynamic Transform"
        f_latex = r"f(z) = z + \frac{1}{z}"
        expr = sp.simplify(z_sym + 1 / z_sym)
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = 1 - \frac{1}{z^2}"
    elif map_id == "inversion":
        title = "Complex Inversion (Circle-Line Duality)"
        f_latex = r"f(z) = \frac{1}{z}"
        expr = sp.simplify(1 / z_sym)
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = -\frac{1}{z^2}"
    elif map_id == "non_holomorphic":
        title = "Non-Holomorphic Benchmark (Conjugate Distortion)"
        f_latex = r"f(z) = \bar{z} + \frac{1}{2}z"
        u_expr = sp.Rational(3, 2) * x
        v_expr = -sp.Rational(1, 2) * y
        deriv_latex = r"\frac{\partial f}{\partial \bar{z}} = 1 \neq 0 \;\text{(Not complex-differentiable)}"
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported map_id: {map_id}")

    ux = sp.simplify(sp.diff(u_expr, x))
    uy = sp.simplify(sp.diff(u_expr, y))
    vx = sp.simplify(sp.diff(v_expr, x))
    vy = sp.simplify(sp.diff(v_expr, y))

    z0_c = complex(x0, y0)
    w0_c = _eval_map_numeric(map_id, z0_c)
    fp_num = _derivative(map_id, z0_c)
    if z0_c == MAP_POLES.get(map_id):
        status, cr_verdict = "singular", "Pole at z₀. The map and its derivative are undefined."
    elif map_id == "non_holomorphic":
        status, cr_verdict = "non_holomorphic", "Non-holomorphic. No complex derivative."
    elif w0_c is None or fp_num is None:
        status, cr_verdict = "numeric_limit", "Point exceeds numerical range."
    elif fp_num == 0:
        status, cr_verdict = "critical", "Holomorphic critical point. Derivative zero, rotation undefined."
    else:
        status, cr_verdict = "regular", "Holomorphic and conformal at z₀."
    mag = abs(fp_num) if fp_num is not None else None
    rot_deg = math.degrees(cmath.phase(fp_num)) if fp_num else None

    offsets = [-grid_radius, -0.5 * grid_radius, 0.0, 0.5 * grid_radius, grid_radius]
    samples = 49
    t_vals = [-grid_radius + (2.0 * grid_radius * i) / (samples - 1) for i in range(samples)]
    curves: list[GridCurve] = []

    # Start a new polyline after clipped samples or pole jumps. Never join across a pole.
    for family in ("horizontal", "vertical"):
        for offset in offsets:
            level = (y0 if family == "horizontal" else x0) + offset
            segment = None
            prev_w = None
            for t in t_vals:
                z = (complex(x0 + t, level) if family == "horizontal"
                     else complex(level, y0 + t))
                w = _eval_map_numeric(map_id, z)
                if w is None or abs(w) > PLOT_LIMIT:
                    segment = None
                    prev_w = None
                    continue
                if prev_w is not None and abs(w - prev_w) > 6.0:
                    segment = None
                if segment is None:
                    segment = GridCurve(family=family, level=round(level, 3),
                                        z_points=[], w_points=[])
                    curves.append(segment)
                segment.z_points.append([round(z.real, 4), round(z.imag, 4)])
                segment.w_points.append([round(w.real, 4), round(w.imag, 4)])
                prev_w = w

    return ConformalResult(
        map_id=map_id,
        title=title,
        f_latex=f_latex,
        u_latex=sp.latex(u_expr),
        v_latex=sp.latex(v_expr),
        ux_latex=sp.latex(ux),
        uy_latex=sp.latex(uy),
        vx_latex=sp.latex(vx),
        vy_latex=sp.latex(vy),
        is_holomorphic=status in ("regular", "critical"),
        cr_verdict=cr_verdict,
        derivative_latex=deriv_latex,
        z0=[x0, y0],
        point_status=status,
        plot_clipped=w0_c is not None and abs(w0_c) > PLOT_LIMIT,
        w0=[w0_c.real, w0_c.imag] if w0_c is not None else None,
        f_prime_val=[fp_num.real, fp_num.imag] if fp_num is not None else None,
        magnification=mag,
        rotation_deg=rot_deg,
        curves=curves,
    )


def _compute_contour(
    contour_id: ContourPresetId,
    cx: float,
    cy: float,
    cr: float,
) -> ContourResult:
    z = sp.Symbol("z")

    if contour_id == "simple_poles_unit":
        title = "Pair of Conjugate Simple Poles"
        integrand_latex = r"g(z) = \frac{1}{z^2 + 1}"
        expr = 1 / (z ** 2 + 1)
        pole_specs = [
            ("z_1 = i", sp.I, 1),
            ("z_2 = -i", -sp.I, 1),
        ]
    elif contour_id == "double_pole":
        title = "Second-Order Pole with Exponential Numerator"
        integrand_latex = r"g(z) = \frac{e^z}{(z - 1)^2}"
        expr = sp.exp(z) / ((z - 1) ** 2)
        pole_specs = [
            ("z_1 = 1", sp.Integer(1), 2),
        ]
    elif contour_id == "trig_singularity":
        title = "Removable Cancellation & Order-3 Origin Pole"
        integrand_latex = r"g(z) = \frac{\sin(z)}{z^4}"
        expr = sp.sin(z) / (z ** 4)
        pole_specs = [
            ("z_1 = 0", sp.Integer(0), 3),
        ]
    elif contour_id == "rational_pair":
        title = "Asymmetric Rational Poles on Real Axis"
        integrand_latex = r"g(z) = \frac{2z + 3}{z(z - 2)}"
        expr = (2 * z + 3) / (z * (z - 2))
        pole_specs = [
            ("z_1 = 0", sp.Integer(0), 1),
            ("z_2 = 2", sp.Integer(2), 1),
        ]
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported contour_id: {contour_id}")

    poles: list[PoleInfo] = []
    enclosed_res_sum = sp.Integer(0)
    enclosed_count = 0

    integral_status = "defined"
    for label, p_sym, order in pole_specs:
        p_c = complex(p_sym.evalf())
        res_sym = sp.simplify(sp.residue(expr, z, p_sym))
        res_c = complex(res_sym.evalf())
        dist = math.hypot(p_c.real - cx, p_c.imag - cy)
        # Compare the submitted decimal coordinates exactly. A separate
        # near-boundary band suppresses numerically ambiguous verdicts.
        dx = Fraction(str(p_c.real)) - Fraction(str(cx))
        dy = Fraction(str(p_c.imag)) - Fraction(str(cy))
        if dx**2 + dy**2 == Fraction(str(cr))**2:
            position = "on_contour"
            integral_status = "undefined"
        elif abs(dist - cr) <= BOUNDARY_TOLERANCE:
            position = "near_contour"
            if integral_status == "defined":
                integral_status = "indeterminate"
        else:
            position = "inside" if dist < cr else "outside"
        if position == "inside":
            enclosed_res_sum = sp.simplify(enclosed_res_sum + res_sym)
            enclosed_count += 1

        poles.append(
            PoleInfo(
                label=label,
                x=round(p_c.real, 4),
                y=round(p_c.imag, 4),
                order=order,
                residue_latex=sp.latex(res_sym),
                residue_re=round(res_c.real, 5),
                residue_im=round(res_c.imag, 5),
                position=position,
                inside_contour=(position == "inside") if position in ("inside", "outside") else None,
            )
        )

    integral_sym = integral_c = None
    if integral_status == "defined":
        integral_sym = sp.simplify(2 * sp.pi * sp.I * enclosed_res_sum)
        integral_c = complex(integral_sym.evalf())

    return ContourResult(
        contour_id=contour_id,
        title=title,
        integrand_latex=integrand_latex,
        contour_x=cx,
        contour_y=cy,
        contour_r=cr,
        integral_status=integral_status,
        poles=poles,
        integral_latex=sp.latex(integral_sym) if integral_sym is not None else None,
        integral_re=round(integral_c.real, 5) if integral_c is not None else None,
        integral_im=round(integral_c.imag, 5) if integral_c is not None else None,
        enclosed_count=enclosed_count,
    )


@router.post("/analyze", response_model=ComplexAnalyzeResponse)
async def analyze_complex(req: ComplexAnalyzeRequest, request: Request) -> ComplexAnalyzeResponse:
    return await request.app.state.workers.run("complex", req, request)


def _analyze_complex(req: ComplexAnalyzeRequest) -> ComplexAnalyzeResponse:
    conformal_res = _compute_conformal(req.map_id, req.x0, req.y0, req.grid_radius)
    contour_res = _compute_contour(req.contour_id, req.contour_x, req.contour_y, req.contour_r)
    return ComplexAnalyzeResponse(conformal=conformal_res, contour=contour_res)
