from pathlib import Path

complex_backend = '''from __future__ import annotations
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
        f_latex = r"f(z) = \frac{z - i}{z + i}"
        expr = sp.simplify((z_sym - sp.I) / (z_sym + sp.I))
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = \frac{2i}{(z + i)^2}"
        is_holo = True
        z_c = complex(x0, y0)
        denom = (z_c + 1j) ** 2
        fp_num = (2j / denom) if abs(denom) > 1e-6 else complex(0.0, 0.0)
    elif map_id == "joukowsky":
        title = "Joukowsky Aerodynamic Transform"
        f_latex = r"f(z) = z + \frac{1}{z}"
        expr = sp.simplify(z_sym + 1 / z_sym)
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = 1 - \frac{1}{z^2}"
        is_holo = True
        z_c = complex(x0, y0)
        fp_num = (1.0 - 1.0 / (z_c ** 2)) if abs(z_c) > 1e-6 else complex(0.0, 0.0)
    elif map_id == "inversion":
        title = "Complex Inversion (Circle-Line Duality)"
        f_latex = r"f(z) = \frac{1}{z}"
        expr = sp.simplify(1 / z_sym)
        u_expr = sp.simplify(sp.re(expr))
        v_expr = sp.simplify(sp.im(expr))
        deriv_latex = r"f'(z) = -\frac{1}{z^2}"
        is_holo = True
        z_c = complex(x0, y0)
        fp_num = (-1.0 / (z_c ** 2)) if abs(z_c) > 1e-6 else complex(0.0, 0.0)
    elif map_id == "non_holomorphic":
        title = "Non-Holomorphic Benchmark (Conjugate Distortion)"
        f_latex = r"f(z) = \bar{z} + \frac{1}{2}z"
        u_expr = sp.Rational(3, 2) * x
        v_expr = -sp.Rational(1, 2) * y
        deriv_latex = r"\frac{\partial f}{\partial \bar{z}} = 1 \neq 0 \;\text{(Not complex-differentiable)}"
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
'''

complex_test = '''from __future__ import annotations
import math
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_conformal_quadratic_and_simple_pole_residue():
    resp = client.post(
        "/api/v1/complex/analyze",
        json={
            "map_id": "quadratic",
            "x0": 1.0,
            "y0": 0.5,
            "grid_radius": 0.6,
            "contour_id": "simple_poles_unit",
            "contour_x": 0.0,
            "contour_y": 0.8,
            "contour_r": 1.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["conformal"]["is_holomorphic"] is True
    assert data["conformal"]["w0"] == [0.75, 1.0]
    assert len(data["conformal"]["curves"]) == 10
    # Contour centered at (0, 0.8) with r=1 encloses z=i (Res = -i/2), so integral = 2*pi*i*(-i/2) = pi
    assert data["contour"]["enclosed_count"] == 1
    assert math.isclose(data["contour"]["integral_re"], math.pi, rel_tol=1e-4)
    assert math.isclose(data["contour"]["integral_im"], 0.0, abs_tol=1e-4)


def test_non_holomorphic_and_trig_pole():
    resp = client.post(
        "/api/v1/complex/analyze",
        json={
            "map_id": "non_holomorphic",
            "x0": 0.5,
            "y0": 0.5,
            "grid_radius": 0.5,
            "contour_id": "trig_singularity",
            "contour_x": 0.0,
            "contour_y": 0.0,
            "contour_r": 1.0,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["conformal"]["is_holomorphic"] is False
    # sin(z)/z^4 has residue -1/6 at z=0 -> integral = -pi*i/3
    assert data["contour"]["enclosed_count"] == 1
    assert math.isclose(data["contour"]["integral_im"], -math.pi / 3.0, rel_tol=1e-4)
'''

complex_lab_tsx = '''import React, { useEffect, useMemo, useState } from "react";
import katex from "katex";
import { Mafs, Coordinates, Polyline, Point, Theme } from "mafs";
import { analyzeComplex } from "@/services/casApi";
import type {
  ComplexAnalyzeResponse,
  ConformalMapId,
  ContourPresetId,
} from "@/types/math";

function MathFormula({ latex, display = false }: { latex: string; display?: boolean }) {
  const html = useMemo(
    () =>
      katex.renderToString(latex, {
        throwOnError: false,
        displayMode: display,
      }),
    [latex, display]
  );
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

const CONFORMAL_MAPS: { id: ConformalMapId; label: string }[] = [
  { id: "quadratic", label: "w = z²" },
  { id: "exponential", label: "w = eᶻ" },
  { id: "mobius_cayley", label: "Cayley (z−i)/(z+i)" },
  { id: "joukowsky", label: "Joukowsky z + 1/z" },
  { id: "inversion", label: "Inversion 1/z" },
  { id: "non_holomorphic", label: "Non-Holomorphic z̄ + ½z" },
];

const CONTOUR_PRESETS: { id: ContourPresetId; label: string }[] = [
  { id: "simple_poles_unit", label: "1 / (z² + 1)" },
  { id: "double_pole", label: "eᶻ / (z − 1)²" },
  { id: "trig_singularity", label: "sin(z) / z⁴" },
  { id: "rational_pair", label: "(2z + 3) / z(z − 2)" },
];

export const ComplexAnalysisLab: React.FC = () => {
  const [activeMode, setActiveMode] = useState<"conformal" | "contour">("conformal");
  const [mapId, setMapId] = useState<ConformalMapId>("quadratic");
  const [x0, setX0] = useState<number>(0.8);
  const [y0, setY0] = useState<number>(0.6);
  const [gridRadius, setGridRadius] = useState<number>(0.7);

  const [contourId, setContourId] = useState<ContourPresetId>("simple_poles_unit");
  const [contourX, setContourX] = useState<number>(0.0);
  const [contourY, setContourY] = useState<number>(0.6);
  const [contourR, setContourR] = useState<number>(1.1);

  const [data, setData] = useState<ComplexAnalyzeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    analyzeComplex({
      map_id: mapId,
      x0,
      y0,
      grid_radius: gridRadius,
      contour_id: contourId,
      contour_x: contourX,
      contour_y: contourY,
      contour_r: contourR,
    })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err.message || "Failed to evaluate complex analysis model.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mapId, x0, y0, gridRadius, contourId, contourX, contourY, contourR]);

  const contourCirclePoints = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [];
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const theta = (2 * Math.PI * i) / steps;
      pts.push([
        contourX + contourR * Math.cos(theta),
        contourY + contourR * Math.sin(theta),
      ]);
    }
    return pts;
  }, [contourX, contourY, contourR]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.75rem",
          padding: "1rem 1.25rem",
          background: "#0f172a",
          color: "#f8fafc",
          borderRadius: "12px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "1.25rem" }}>
            Complex Analysis &amp; Conformal Mapping Lab
          </h2>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "#94a3b8" }}>
            Holomorphic Grid Warping, Cauchy-Riemann Diagnostics &amp; Cauchy Residue Theorem
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => setActiveMode("conformal")}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              border: "none",
              cursor: "pointer",
              fontWeight: 600,
              background: activeMode === "conformal" ? "#38bdf8" : "#1e293b",
              color: activeMode === "conformal" ? "#0f172a" : "#e2e8f0",
            }}
          >
            Mode 1: Conformal Mapping w = f(z)
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("contour")}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              border: "none",
              cursor: "pointer",
              fontWeight: 600,
              background: activeMode === "contour" ? "#38bdf8" : "#1e293b",
              color: activeMode === "contour" ? "#0f172a" : "#e2e8f0",
            }}
          >
            Mode 2: Poles &amp; Residue Contours
          </button>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: "0.75rem 1rem",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            borderRadius: "8px",
            fontSize: "0.9rem",
          }}
        >
          {error}
        </div>
      )}

      {activeMode === "conformal" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "1rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
              {CONFORMAL_MAPS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMapId(m.id)}
                  style={{
                    padding: "0.38rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                    fontWeight: mapId === m.id ? 700 : 500,
                    background: mapId === m.id ? "#1d4ed8" : "#f8fafc",
                    color: mapId === m.id ? "#ffffff" : "#1e293b",
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "0.85rem",
              }}
            >
              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.85rem" }}>
                <span>
                  Probe Re(z₀) = x₀: <strong>{x0.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={-2.0}
                  max={2.0}
                  step={0.1}
                  value={x0}
                  onChange={(e) => setX0(Number(e.target.value))}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.85rem" }}>
                <span>
                  Probe Im(z₀) = y₀: <strong>{y0.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={-2.0}
                  max={2.0}
                  step={0.1}
                  value={y0}
                  onChange={(e) => setY0(Number(e.target.value))}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.85rem" }}>
                <span>
                  Grid Half-Width r: <strong>{gridRadius.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={0.3}
                  max={1.4}
                  step={0.1}
                  value={gridRadius}
                  onChange={(e) => setGridRadius(Number(e.target.value))}
                />
              </label>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
                gap: "1rem",
              }}
            >
              <div style={{ border: "1px solid #cbd5e1", borderRadius: "10px", overflow: "hidden" }}>
                <div style={{ padding: "0.45rem 0.75rem", background: "#f1f5f9", fontSize: "0.82rem", fontWeight: 700 }}>
                  Domain z-Plane (z = x + iy)
                </div>
                <Mafs viewBox={{ x: [-3.2, 3.2], y: [-3.2, 3.2] }} height={290}>
                  <Coordinates.Cartesian />
                  {data?.conformal.curves.map((c, idx) =>
                    c.z_points.length > 1 ? (
                      <Polyline
                        key={`z-${idx}`}
                        points={c.z_points as [number, number][]}
                        color={c.family === "horizontal" ? Theme.blue : "#0d9488"}
                        weight={2}
                      />
                    ) : null
                  )}
                  {data && (
                    <Point
                      x={data.conformal.z0[0]}
                      y={data.conformal.z0[1]}
                      color="#dc2626"
                    />
                  )}
                </Mafs>
              </div>

              <div style={{ border: "1px solid #cbd5e1", borderRadius: "10px", overflow: "hidden" }}>
                <div style={{ padding: "0.45rem 0.75rem", background: "#f1f5f9", fontSize: "0.82rem", fontWeight: 700 }}>
                  Codomain w-Plane (w = u + iv = f(z))
                </div>
                <Mafs viewBox={{ x: [-4.0, 4.0], y: [-4.0, 4.0] }} height={290}>
                  <Coordinates.Cartesian />
                  {data?.conformal.curves.map((c, idx) =>
                    c.w_points.length > 1 ? (
                      <Polyline
                        key={`w-${idx}`}
                        points={c.w_points as [number, number][]}
                        color={c.family === "horizontal" ? Theme.blue : "#0d9488"}
                        weight={2.2}
                      />
                    ) : null
                  )}
                  {data && (
                    <Point
                      x={data.conformal.w0[0]}
                      y={data.conformal.w0[1]}
                      color="#dc2626"
                    />
                  )}
                </Mafs>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", fontSize: "0.8rem", color: "#475569" }}>
              <span><strong style={{ color: "#2563eb" }}>━━</strong> Horizontal Im(z) = const</span>
              <span><strong style={{ color: "#0d9488" }}>━━</strong> Vertical Re(z) = const</span>
              <span><strong style={{ color: "#dc2626" }}>●</strong> Probe z₀ → w₀</span>
              {loading && <span>Syncing SymPy...</span>}
            </div>
          </div>

          {data && (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                padding: "1rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.85rem",
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#0f172a" }}>
                  {data.conformal.title}
                </h3>
                <span
                  style={{
                    padding: "0.3rem 0.65rem",
                    borderRadius: "999px",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    background: data.conformal.is_holomorphic ? "#dcfce7" : "#fee2e2",
                    color: data.conformal.is_holomorphic ? "#166534" : "#991b1b",
                  }}
                >
                  {data.conformal.cr_verdict}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.65rem" }}>
                <div style={{ padding: "0.65rem", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <div style={{ color: "#64748b", fontSize: "0.75rem" }}>Mapping &amp; Derivative</div>
                  <div style={{ marginTop: "0.25rem" }}>
                    <MathFormula latex={data.conformal.f_latex} /> &nbsp;|&nbsp;{" "}
                    <MathFormula latex={data.conformal.derivative_latex} />
                  </div>
                </div>

                <div style={{ padding: "0.65rem", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <div style={{ color: "#64748b", fontSize: "0.75rem" }}>Real &amp; Imaginary Components</div>
                  <div style={{ marginTop: "0.25rem", fontSize: "0.88rem" }}>
                    u = <MathFormula latex={data.conformal.u_latex} />, &nbsp; v ={" "}
                    <MathFormula latex={data.conformal.v_latex} />
                  </div>
                </div>

                <div style={{ padding: "0.65rem", background: "#f8fafc", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                  <div style={{ color: "#64748b", fontSize: "0.75rem" }}>Local Scaling &amp; Rotation at z₀</div>
                  <div style={{ marginTop: "0.25rem", fontWeight: 700, fontSize: "0.9rem" }}>
                    |f&apos;(z₀)| = {data.conformal.magnification} &nbsp;|&nbsp; arg f&apos;(z₀) = {data.conformal.rotation_deg}°
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: "0.5rem",
                  background: "#f1f5f9",
                  padding: "0.65rem",
                  borderRadius: "8px",
                  fontSize: "0.84rem",
                }}
              >
                <div>
                  <span style={{ color: "#64748b" }}>uₓ = </span>
                  <MathFormula latex={data.conformal.ux_latex} />
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>vᵧ = </span>
                  <MathFormula latex={data.conformal.vy_latex} />
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>uᵧ = </span>
                  <MathFormula latex={data.conformal.uy_latex} />
                </div>
                <div>
                  <span style={{ color: "#64748b" }}>vₓ = </span>
                  <MathFormula latex={data.conformal.vx_latex} />
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
            gap: "1.25rem",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "1rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              {CONTOUR_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setContourId(item.id)}
                  style={{
                    padding: "0.35rem 0.7rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                    fontWeight: contourId === item.id ? 700 : 500,
                    background: contourId === item.id ? "#7c3aed" : "#f8fafc",
                    color: contourId === item.id ? "#ffffff" : "#1e293b",
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.6rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.82rem" }}>
                <span>Center Re(c): <strong>{contourX.toFixed(2)}</strong></span>
                <input
                  type="range"
                  min={-2.5}
                  max={2.5}
                  step={0.1}
                  value={contourX}
                  onChange={(e) => setContourX(Number(e.target.value))}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.82rem" }}>
                <span>Center Im(c): <strong>{contourY.toFixed(2)}</strong></span>
                <input
                  type="range"
                  min={-2.5}
                  max={2.5}
                  step={0.1}
                  value={contourY}
                  onChange={(e) => setContourY(Number(e.target.value))}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: "0.2rem", fontSize: "0.82rem" }}>
                <span>Radius R: <strong>{contourR.toFixed(2)}</strong></span>
                <input
                  type="range"
                  min={0.3}
                  max={3.0}
                  step={0.1}
                  value={contourR}
                  onChange={(e) => setContourR(Number(e.target.value))}
                />
              </label>
            </div>

            <div style={{ borderRadius: "10px", overflow: "hidden", border: "1px solid #cbd5e1" }}>
              <Mafs viewBox={{ x: [-3.5, 3.5], y: [-3.5, 3.5] }} height={320}>
                <Coordinates.Cartesian />
                <Polyline points={contourCirclePoints} color="#7c3aed" weight={3} />
                <Point x={contourX} y={contourY} color="#64748b" />
                {data?.contour.poles.map((p, idx) => (
                  <Point
                    key={idx}
                    x={p.x}
                    y={p.y}
                    color={p.inside_contour ? "#dc2626" : "#94a3b8"}
                  />
                ))}
              </Mafs>
            </div>

            <div style={{ display: "flex", gap: "1rem", fontSize: "0.82rem", color: "#475569" }}>
              <span><strong style={{ color: "#7c3aed" }}>◯</strong> Positively Oriented Contour C</span>
              <span><strong style={{ color: "#dc2626" }}>●</strong> Enclosed Pole</span>
              <span><strong style={{ color: "#94a3b8" }}>●</strong> Exterior Pole</span>
            </div>
          </div>

          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "1rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.9rem",
            }}
          >
            {data && (
              <>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", color: "#0f172a" }}>
                    {data.contour.title}
                  </h3>
                  <div style={{ marginTop: "0.5rem", padding: "0.6rem", background: "#f8fafc", borderRadius: "8px" }}>
                    <MathFormula latex={data.contour.integrand_latex} display />
                  </div>
                </div>

                <div style={{ padding: "0.75rem", background: "#f5f3ff", border: "1px solid #ddd6fe", borderRadius: "8px" }}>
                  <div style={{ color: "#5b21b6", fontSize: "0.78rem", fontWeight: 700, marginBottom: "0.3rem" }}>
                    Cauchy Residue Theorem ({data.contour.enclosed_count} pole{data.contour.enclosed_count === 1 ? "" : "s"} enclosed)
                  </div>
                  <MathFormula
                    latex={`\\oint_C g(z)\\,dz = 2\\pi i \\sum_{z_k \\in \\text{int}(C)} \\operatorname{Res}(g, z_k) = ${data.contour.integral_latex}`}
                    display
                  />
                  <div style={{ fontSize: "0.82rem", color: "#4c1d95", marginTop: "0.25rem" }}>
                    Numeric value: {data.contour.integral_re} {data.contour.integral_im >= 0 ? "+" : "−"}{" "}
                    {Math.abs(data.contour.integral_im)}i
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                  <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#334155" }}>
                    Singularity &amp; Residue Breakdown
                  </div>
                  {data.contour.poles.map((p, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.55rem 0.7rem",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                        background: p.inside_contour ? "#fef2f2" : "#f8fafc",
                        fontSize: "0.84rem",
                      }}
                    >
                      <div>
                        <strong>{p.label}</strong> (order {p.order}) —{" "}
                        <span style={{ color: p.inside_contour ? "#b91c1c" : "#64748b", fontWeight: 600 }}>
                          {p.inside_contour ? "Inside C" : "Outside C"}
                        </span>
                      </div>
                      <div>
                        Res = <MathFormula latex={p.residue_latex} />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ComplexAnalysisLab;
'''

Path("backend/app/api/v1/complex_analysis.py").write_text(complex_backend, encoding="utf-8")
Path("backend/tests/test_complex_analysis.py").write_text(complex_test, encoding="utf-8")
Path("frontend/src/curriculum/university/labs/ComplexAnalysisLab.tsx").write_text(complex_lab_tsx, encoding="utf-8")

# 1. Append types to frontend/src/types/math.ts
types_path = Path("frontend/src/types/math.ts")
types_text = types_path.read_text(encoding="utf-8")
if "ComplexAnalyzeResponse" not in types_text:
    extra_types = '''

export type ConformalMapId =
  | "quadratic"
  | "exponential"
  | "mobius_cayley"
  | "joukowsky"
  | "inversion"
  | "non_holomorphic";

export type ContourPresetId =
  | "simple_poles_unit"
  | "double_pole"
  | "trig_singularity"
  | "rational_pair";

export interface ComplexAnalyzeRequest {
  map_id: ConformalMapId;
  x0: number;
  y0: number;
  grid_radius: number;
  contour_id: ContourPresetId;
  contour_x: number;
  contour_y: number;
  contour_r: number;
}

export interface GridCurve {
  family: "horizontal" | "vertical";
  level: number;
  z_points: number[][];
  w_points: number[][];
}

export interface ConformalResult {
  map_id: ConformalMapId;
  title: string;
  f_latex: string;
  u_latex: string;
  v_latex: string;
  ux_latex: string;
  uy_latex: string;
  vx_latex: string;
  vy_latex: string;
  is_holomorphic: boolean;
  cr_verdict: string;
  derivative_latex: string;
  z0: number[];
  w0: number[];
  f_prime_val: number[];
  magnification: number;
  rotation_deg: number;
  curves: GridCurve[];
}

export interface PoleInfo {
  label: string;
  x: number;
  y: number;
  order: number;
  residue_latex: string;
  residue_re: number;
  residue_im: number;
  inside_contour: boolean;
}

export interface ContourResult {
  contour_id: ContourPresetId;
  title: string;
  integrand_latex: string;
  contour_x: number;
  contour_y: number;
  contour_r: number;
  poles: PoleInfo[];
  integral_latex: string;
  integral_re: number;
  integral_im: number;
  enclosed_count: number;
}

export interface ComplexAnalyzeResponse {
  conformal: ConformalResult;
  contour: ContourResult;
}
'''
    types_path.write_text(types_text + extra_types, encoding="utf-8")

# 2. Add analyzeComplex to frontend/src/services/casApi.ts
cas_path = Path("frontend/src/services/casApi.ts")
cas_text = cas_path.read_text(encoding="utf-8")
if "analyzeComplex" not in cas_text:
    cas_text = cas_text.replace(
        '} from "@/types/math";',
        '  ComplexAnalyzeRequest,\n  ComplexAnalyzeResponse,\n} from "@/types/math";',
    )
    cas_text += '''

export async function analyzeComplex(
  payload: ComplexAnalyzeRequest
): Promise<ComplexAnalyzeResponse> {
  const response = await fetch(`${API_BASE}/complex/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Complex analysis evaluation failed (${response.status})`);
  }

  return response.json() as Promise<ComplexAnalyzeResponse>;
}
'''
    cas_path.write_text(cas_text, encoding="utf-8")

# 3. Wire backend/app/api/v1/router.py
router_path = Path("backend/app/api/v1/router.py")
router_text = router_path.read_text(encoding="utf-8")
if "complex_router" not in router_text:
    lines = router_text.splitlines()
    last_import_idx = max(i for i, l in enumerate(lines) if l.startswith("from app.api.v1."))
    lines.insert(last_import_idx + 1, "from app.api.v1.complex_analysis import router as complex_router")
    last_include_idx = max(i for i, l in enumerate(lines) if "api_router.include_router(" in l)
    lines.insert(last_include_idx + 1, 'api_router.include_router(complex_router, prefix="/complex", tags=["complex"])')
    router_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

# 4. Wire frontend/src/App.tsx
app_path = Path("frontend/src/App.tsx")
app_text = app_path.read_text(encoding="utf-8")
if "ComplexAnalysisLab" not in app_text:
    fourier_import = 'import { FourierPdeLab } from "@/curriculum/university/labs/FourierPdeLab";'
    assert fourier_import in app_text, "Could not locate FourierPdeLab import"
    app_text = app_text.replace(
        fourier_import,
        fourier_import + '\nimport { ComplexAnalysisLab } from "@/curriculum/university/labs/ComplexAnalysisLab";',
        1,
    )

    assert '| "uni_fourier_pde"' in app_text, "Could not locate uni_fourier_pde union member"
    app_text = app_text.replace('| "uni_fourier_pde"', '| "uni_fourier_pde" | "uni_complex_2d"', 1)

    fourier_btn_anchor = "Uni: Fourier &amp; PDEs\n          </button>"
    assert fourier_btn_anchor in app_text, "Could not locate Fourier tab button"
    complex_btn = '''Uni: Fourier &amp; PDEs
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeLab === "uni_complex_2d"}
            className={`tab-btn ${activeLab === "uni_complex_2d" ? "active" : ""}`}
            onClick={() => setActiveLab("uni_complex_2d")}
          >
            Uni: Complex Analysis
          </button>'''
    app_text = app_text.replace(fourier_btn_anchor, complex_btn, 1)

    fourier_render = '{activeLab === "uni_fourier_pde" && <FourierPdeLab />}'
    assert fourier_render in app_text, "Could not locate FourierPdeLab render line"
    app_text = app_text.replace(
        fourier_render,
        fourier_render + '\n            {activeLab === "uni_complex_2d" && <ComplexAnalysisLab />}',
        1,
    )

    app_path.write_text(app_text, encoding="utf-8")

print("Successfully generated and wired Phase 8 Complex Analysis & Conformal Mapping Lab.")
