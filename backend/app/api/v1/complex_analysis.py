from __future__ import annotations
import cmath
import math
from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
import sympy as sp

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


class ComplexAnalyzeRequest(BaseModel):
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
    w0: list[float]
    f_prime_val: list[float]
    magnification: float
    rotation_deg: float
    curves: list[GridCurve]


class PoleInfo(BaseModel):
    label: str
    x: float
    y: float
    order: int
    residue_latex: str
    residue_re: float
    residue_im: float
    inside_contour: bool


class ContourResult(BaseModel):
    contour_id: ContourPresetId
    title: str
    integrand_latex: str
    contour_x: float
    contour_y: float
    contour_r: float
    poles: list[PoleInfo]
    integral_latex: str
    integral_re: float
    integral_im: float
    enclosed_count: int


class ComplexAnalyzeResponse(BaseModel):
    conformal: ConformalResult
    contour: ContourResult


def _eval_map_numeric(map_id: ConformalMapId, z: complex) -> complex | None:
    try:
        if map_id == "quadratic":
            w = z ** 2
        elif map_id == "exponential":
            w = cmath.exp(z)
        elif map_id == "mobius_cayley":
            denom = z + 1j
            if abs(denom) < 1e-4:
                return None
            w = (z - 1j) / denom
        elif map_id == "joukowsky":
            if abs(z) < 1e-4:
                return None
            w = z + (1.0 / z)
        elif map_id == "inversion":
            if abs(z) < 1e-4:
                return None
            w = 1.0 / z
        elif map_id == "non_holomorphic":
            w = z.conjugate() + 0.5 * z
        else:
            return None
        if math.isnan(w.real) or math.isnan(w.imag) or abs(w) > 25.0:
            return None
        return w
    except Exception:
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
        is_holo = True
        fp_num = 2.0 * complex(x0, y0)
    elif map_id == "exponential":
        title = "Complex Exponential Map"
        f_latex = r"f(z) = e^z"
        u_expr = sp.exp(x) * sp.cos(y)
        v_expr = sp.exp(x) * sp.sin(y)
        deriv_latex = r"f'(z) = e^z"
        is_holo = True
        fp_num = cmath.exp(complex(x0, y0))
    elif map_id == "mobius_cayley":
        title = "Cayley Möbius Transform (Upper Half-Plane → Disk)"
        f_latex = r"f(z) = rac{z - i}{z + i}"
        expr = sp.simplify((z_sym - sp.I) / (z_sym + sp.I))
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = rac{2i}{(z + i)^2}"
        is_holo = True
        z_c = complex(x0, y0)
        denom = (z_c + 1j) ** 2
        fp_num = (2j / denom) if abs(denom) > 1e-6 else complex(0.0, 0.0)
    elif map_id == "joukowsky":
        title = "Joukowsky Aerodynamic Transform"
        f_latex = r"f(z) = z + rac{1}{z}"
        expr = sp.simplify(z_sym + 1 / z_sym)
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = 1 - rac{1}{z^2}"
        is_holo = True
        z_c = complex(x0, y0)
        fp_num = (1.0 - 1.0 / (z_c ** 2)) if abs(z_c) > 1e-6 else complex(0.0, 0.0)
    elif map_id == "inversion":
        title = "Complex Inversion (Circle-Line Duality)"
        f_latex = r"f(z) = rac{1}{z}"
        expr = sp.simplify(1 / z_sym)
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = -rac{1}{z^2}"
        is_holo = True
        z_c = complex(x0, y0)
        fp_num = (-1.0 / (z_c ** 2)) if abs(z_c) > 1e-6 else complex(0.0, 0.0)
    elif map_id == "non_holomorphic":
        title = "Non-Holomorphic Benchmark (Conjugate Distortion)"
        f_latex = r"f(z) = ar{z} + rac{1}{2}z"
        u_expr = sp.Rational(3, 2) * x
        v_expr = -sp.Rational(1, 2) * y
        deriv_latex = r"rac{\partial f}{\partial ar{z}} = 1 
eq 0 \;	ext{(Not complex-differentiable)}"
        is_holo = False
        fp_num = complex(0.0, 0.0)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported map_id: {map_id}")

    ux = sp.simplify(sp.diff(u_expr, x))
    uy = sp.simplify(sp.diff(u_expr, y))
    vx = sp.simplify(sp.diff(v_expr, x))
    vy = sp.simplify(sp.diff(v_expr, y))

    if is_holo:
        if abs(fp_num) < 1e-5:
            cr_verdict = "Holomorphic, but critical point f'(z₀) = 0 (conformality breaks)"
        else:
            cr_verdict = "Holomorphic & Conformal: u_x = v_y and u_y = -v_x with f'(z₀) ≠ 0"
    else:
        cr_verdict = "Non-Holomorphic: u_x ≠ v_y (angles and orientation are distorted)"

    z0_c = complex(x0, y0)
    w0_c = _eval_map_numeric(map_id, z0_c) or complex(0.0, 0.0)
    mag = abs(fp_num) if is_holo else 0.0
    rot_deg = math.degrees(cmath.phase(fp_num)) if (is_holo and mag > 1e-8) else 0.0

    # Build 5 horizontal and 5 vertical grid lines centered at (x0, y0)
    offsets = [-grid_radius, -0.5 * grid_radius, 0.0, 0.5 * grid_radius, grid_radius]
    samples = 49
    t_vals = [-grid_radius + (2.0 * grid_radius * i) / (samples - 1) for i in range(samples)]
    curves: list[GridCurve] = []

    for dy in offsets:
        yk = y0 + dy
        z_pts: list[list[float]] = []
        w_pts: list[list[float]] = []
        for dx in t_vals:
            xk = x0 + dx
            w_val = _eval_map_numeric(map_id, complex(xk, yk))
            if w_val is not None:
                z_pts.append([round(xk, 4), round(yk, 4)])
                w_pts.append([round(w_val.real, 4), round(w_val.imag, 4)])
        curves.append(
            GridCurve(
                family="horizontal",
                level=round(yk, 3),
                z_points=z_pts,
                w_points=w_pts,
            )
        )

    for dx in offsets:
        xk = x0 + dx
        z_pts = []
        w_pts = []
        for dy in t_vals:
            yk = y0 + dy
            w_val = _eval_map_numeric(map_id, complex(xk, yk))
            if w_val is not None:
                z_pts.append([round(xk, 4), round(yk, 4)])
                w_pts.append([round(w_val.real, 4), round(w_val.imag, 4)])
        curves.append(
            GridCurve(
                family="vertical",
                level=round(xk, 3),
                z_points=z_pts,
                w_points=w_pts,
            )
        )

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
        is_holomorphic=is_holo,
        cr_verdict=cr_verdict,
        derivative_latex=deriv_latex,
        z0=[round(x0, 4), round(y0, 4)],
        w0=[round(w0_c.real, 4), round(w0_c.imag, 4)],
        f_prime_val=[round(fp_num.real, 4), round(fp_num.imag, 4)],
        magnification=round(mag, 4),
        rotation_deg=round(rot_deg, 2),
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
        integrand_latex = r"g(z) = rac{1}{z^2 + 1}"
        expr = 1 / (z ** 2 + 1)
        pole_specs = [
            ("z_1 = i", sp.I, 1),
            ("z_2 = -i", -sp.I, 1),
        ]
    elif contour_id == "double_pole":
        title = "Second-Order Pole with Exponential Numerator"
        integrand_latex = r"g(z) = rac{e^z}{(z - 1)^2}"
        expr = sp.exp(z) / ((z - 1) ** 2)
        pole_specs = [
            ("z_1 = 1", sp.Integer(1), 2),
        ]
    elif contour_id == "trig_singularity":
        title = "Removable Cancellation & Order-3 Origin Pole"
        integrand_latex = r"g(z) = rac{\sin(z)}{z^4}"
        expr = sp.sin(z) / (z ** 4)
        pole_specs = [
            ("z_1 = 0", sp.Integer(0), 3),
        ]
    elif contour_id == "rational_pair":
        title = "Asymmetric Rational Poles on Real Axis"
        integrand_latex = r"g(z) = rac{2z + 3}{z(z - 2)}"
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

    for label, p_sym, order in pole_specs:
        p_c = complex(p_sym.evalf())
        res_sym = sp.simplify(sp.residue(expr, z, p_sym))
        res_c = complex(res_sym.evalf())
        dist = math.hypot(p_c.real - cx, p_c.imag - cy)
        inside = dist < (cr - 1e-6)
        if inside:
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
                inside_contour=inside,
            )
        )

    integral_sym = sp.simplify(2 * sp.pi * sp.I * enclosed_res_sum)
    integral_c = complex(integral_sym.evalf())

    return ContourResult(
        contour_id=contour_id,
        title=title,
        integrand_latex=integrand_latex,
        contour_x=round(cx, 3),
        contour_y=round(cy, 3),
        contour_r=round(cr, 3),
        poles=poles,
        integral_latex=sp.latex(integral_sym),
        integral_re=round(integral_c.real, 5),
        integral_im=round(integral_c.imag, 5),
        enclosed_count=enclosed_count,
    )


@router.post("/analyze", response_model=ComplexAnalyzeResponse)
async def analyze_complex(req: ComplexAnalyzeRequest) -> ComplexAnalyzeResponse:
    conformal_res = _compute_conformal(req.map_id, req.x0, req.y0, req.grid_radius)
    contour_res = _compute_contour(req.contour_id, req.contour_x, req.contour_y, req.contour_r)
    return ComplexAnalyzeResponse(conformal=conformal_res, contour=contour_res)
