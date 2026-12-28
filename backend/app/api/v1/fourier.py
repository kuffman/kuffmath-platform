from __future__ import annotations
import math
from typing import Literal
from fastapi import Request
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
import sympy as sp

router = APIRouter()

WaveformId = Literal["square", "sawtooth", "triangle", "rectified_sine", "parabolic"]
PdeId = Literal["heat_plucked", "heat_step", "wave_plucked", "wave_standing"]


class FourierPdeRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    waveform_id: WaveformId = "square"
    n_terms: int = Field(default=7, ge=1, le=30)
    pde_id: PdeId = "heat_plucked"
    diffusivity_or_speed: float = Field(default=1.0, gt=0.05, le=5.0)
    t_val: float = Field(default=0.25, ge=0.0, le=10.0)


class HarmonicItem(BaseModel):
    n: int
    an: float
    bn: float
    amplitude: float


class FourierSeriesResult(BaseModel):
    waveform_id: WaveformId
    title: str
    piecewise_latex: str
    a0_latex: str
    an_formula_latex: str
    bn_formula_latex: str
    series_latex: str
    harmonics: list[HarmonicItem]
    x_grid: list[float]
    target_y: list[float]
    approx_y: list[float]
    parseval_exact: float
    parseval_partial: float
    parseval_ratio_pct: float
    max_overshoot: float


class PdeModalItem(BaseModel):
    n: int
    initial_coeff: float
    current_coeff: float
    temporal_factor: float


class PdeSolutionResult(BaseModel):
    pde_id: PdeId
    pde_title: str
    pde_latex: str
    bc_ic_latex: str
    modal_solution_latex: str
    x_grid: list[float]
    u_initial: list[float]
    u_current: list[float]
    modal_weights: list[PdeModalItem]
    modal_energy: float


class FourierPdeResponse(BaseModel):
    fourier: FourierSeriesResult
    pde: PdeSolutionResult


def _compute_fourier(waveform_id: WaveformId, n_terms: int) -> FourierSeriesResult:
    x = sp.Symbol("x", real=True)
    n_sym = sp.Symbol("n", integer=True, positive=True)
    pi = sp.pi

    if waveform_id == "square":
        title = "Square Wave (Odd Jump Discontinuity)"
        piecewise_latex = r"f(x) = \begin{cases} -1, & -\pi < x < 0 \\ 1, & 0 < x < \pi \end{cases}"
        a0_expr = sp.Integer(0)
        an_expr = sp.Integer(0)
        bn_expr = sp.Rational(2, 1) * (1 - (-1) ** n_sym) / (n_sym * pi)
        series_latex = r"S_N(x) = \sum_{k=1}^{\lceil N/2 \rceil} \frac{4}{(2k-1)\pi} \sin\big((2k-1)x\big)"
        exact_power = 1.0
        target_fn = lambda xv: 1.0 if xv > 1e-12 else (-1.0 if xv < -1e-12 else 0.0)
    elif waveform_id == "sawtooth":
        title = "Sawtooth Ramp Wave"
        piecewise_latex = r"f(x) = \frac{x}{\pi}, \quad -\pi < x < \pi"
        a0_expr = sp.Integer(0)
        an_expr = sp.Integer(0)
        bn_expr = 2 * (-1) ** (n_sym + 1) / (n_sym * pi)
        series_latex = r"S_N(x) = \sum_{n=1}^{N} \frac{2(-1)^{n+1}}{n\pi} \sin(nx)"
        exact_power = float(sp.Rational(1, 3))
        target_fn = lambda xv: xv / math.pi
    elif waveform_id == "triangle":
        title = "Symmetric Triangle Wave (Continuous)"
        piecewise_latex = r"f(x) = 1 - \frac{2|x|}{\pi}, \quad -\pi \le x \le \pi"
        a0_expr = sp.Integer(0)
        an_expr = 4 * (1 - (-1) ** n_sym) / (n_sym ** 2 * pi ** 2)
        bn_expr = sp.Integer(0)
        series_latex = r"S_N(x) = \sum_{k=1}^{\lceil N/2 \rceil} \frac{8}{(2k-1)^2\pi^2} \cos\big((2k-1)x\big)"
        exact_power = float(sp.Rational(1, 3))
        target_fn = lambda xv: 1.0 - (2.0 * abs(xv) / math.pi)
    elif waveform_id == "rectified_sine":
        title = "Full-Wave Rectified Sine"
        piecewise_latex = r"f(x) = |\sin(x)|, \quad -\pi \le x \le \pi"
        a0_expr = sp.Rational(4, 1) / pi
        an_expr = sp.Piecewise(
            (sp.Integer(0), sp.Eq(n_sym, 1)),
            (-2 * (1 + (-1) ** n_sym) / (pi * (n_sym ** 2 - 1)), True),
        )
        bn_expr = sp.Integer(0)
        series_latex = r"S_N(x) = \frac{2}{\pi} - \frac{4}{\pi} \sum_{m=1}^{\lfloor N/2 \rfloor} \frac{\cos(2mx)}{4m^2 - 1}"
        exact_power = 0.5
        target_fn = lambda xv: abs(math.sin(xv))
    elif waveform_id == "parabolic":
        title = "Parabolic Pulse"
        piecewise_latex = r"f(x) = 1 - \left(\frac{x}{\pi}\right)^2, \quad -\pi \le x \le \pi"
        a0_expr = sp.Rational(4, 3)
        an_expr = 4 * (-1) ** (n_sym + 1) / (n_sym ** 2 * pi ** 2)
        bn_expr = sp.Integer(0)
        series_latex = r"S_N(x) = \frac{2}{3} + \sum_{n=1}^{N} \frac{4(-1)^{n+1}}{n^2\pi^2} \cos(nx)"
        exact_power = float(sp.Rational(8, 15))
        target_fn = lambda xv: 1.0 - (xv / math.pi) ** 2
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported waveform_id: {waveform_id}")

    a0_val = float(a0_expr.evalf())
    harmonics: list[HarmonicItem] = []
    partial_power = (a0_val ** 2) / 4.0

    for k in range(1, n_terms + 1):
        an_k = float(an_expr.subs(n_sym, k).evalf())
        bn_k = float(bn_expr.subs(n_sym, k).evalf())
        amp_k = math.hypot(an_k, bn_k)
        partial_power += 0.5 * (an_k ** 2 + bn_k ** 2)
        harmonics.append(
            HarmonicItem(
                n=k,
                an=round(an_k, 6),
                bn=round(bn_k, 6),
                amplitude=round(amp_k, 6),
            )
        )

    num_pts = 241
    x_grid = [-math.pi + (2.0 * math.pi * i) / (num_pts - 1) for i in range(num_pts)]
    target_y: list[float] = []
    approx_y: list[float] = []
    max_overshoot = 0.0

    jump_guard = math.pi / (2.0 * max(1, n_terms) + 1.0)
    for xv in x_grid:
        ty = target_fn(xv)
        sy = 0.5 * a0_val
        for h in harmonics:
            sy += h.an * math.cos(h.n * xv) + h.bn * math.sin(h.n * xv)
        target_y.append(round(ty, 5))
        approx_y.append(round(sy, 5))
        near_zero_jump = waveform_id == "square" and abs(xv) < jump_guard
        near_pi_jump = waveform_id in ("square", "sawtooth") and abs(abs(xv) - math.pi) < jump_guard
        if not near_zero_jump and not near_pi_jump:
            max_overshoot = max(max_overshoot, abs(sy - ty))

    ratio_pct = min(100.0, (partial_power / exact_power) * 100.0) if exact_power > 0 else 100.0

    return FourierSeriesResult(
        waveform_id=waveform_id,
        title=title,
        piecewise_latex=piecewise_latex,
        a0_latex=sp.latex(a0_expr),
        an_formula_latex=sp.latex(an_expr),
        bn_formula_latex=sp.latex(bn_expr),
        series_latex=series_latex,
        harmonics=harmonics,
        x_grid=[round(v, 5) for v in x_grid],
        target_y=target_y,
        approx_y=approx_y,
        parseval_exact=round(exact_power, 6),
        parseval_partial=round(partial_power, 6),
        parseval_ratio_pct=round(ratio_pct, 2),
        max_overshoot=round(max_overshoot, 5),
    )


def _compute_pde(
    pde_id: PdeId,
    c_param: float,
    t_val: float,
    n_terms: int,
) -> PdeSolutionResult:
    num_pts = 161
    x_grid = [(math.pi * i) / (num_pts - 1) for i in range(num_pts)]
    modal_weights: list[PdeModalItem] = []

    if pde_id == "heat_plucked":
        pde_title = "1D Heat Equation — Triangular Bar Cooling"
        pde_latex = r"\frac{\partial u}{\partial t} = \alpha \frac{\partial^2 u}{\partial x^2}, \quad 0 < x < \pi,\; t > 0"
        bc_ic_latex = r"u(0,t)=u(\pi,t)=0, \quad u(x,0)=\min(x, \pi-x)"
        modal_solution_latex = r"u(x,t) = \sum_{n=1}^{N} \frac{4\sin(n\pi/2)}{n^2\pi} e^{-\alpha n^2 t} \sin(nx)"
        for n in range(1, n_terms + 1):
            c0 = (4.0 * math.sin(n * math.pi / 2.0)) / ((n ** 2) * math.pi)
            tf = math.exp(-c_param * (n ** 2) * t_val)
            modal_weights.append(
                PdeModalItem(
                    n=n,
                    initial_coeff=round(c0, 6),
                    current_coeff=round(c0 * tf, 6),
                    temporal_factor=round(tf, 6),
                )
            )
    elif pde_id == "heat_step":
        pde_title = "1D Heat Equation — Central Thermal Pulse"
        pde_latex = r"\frac{\partial u}{\partial t} = \alpha \frac{\partial^2 u}{\partial x^2}, \quad 0 < x < \pi,\; t > 0"
        bc_ic_latex = r"u(0,t)=u(\pi,t)=0, \quad u(x,0)=\mathbf{1}_{[\pi/4,\, 3\pi/4]}(x)"
        modal_solution_latex = r"u(x,t) = \sum_{n=1}^{N} \frac{2[\cos(n\pi/4)-\cos(3n\pi/4)]}{n\pi} e^{-\alpha n^2 t} \sin(nx)"
        for n in range(1, n_terms + 1):
            c0 = (2.0 * (math.cos(n * math.pi / 4.0) - math.cos(3.0 * n * math.pi / 4.0))) / (n * math.pi)
            tf = math.exp(-c_param * (n ** 2) * t_val)
            modal_weights.append(
                PdeModalItem(
                    n=n,
                    initial_coeff=round(c0, 6),
                    current_coeff=round(c0 * tf, 6),
                    temporal_factor=round(tf, 6),
                )
            )
    elif pde_id == "wave_plucked":
        pde_title = "1D Wave Equation — Asymmetric Plucked String"
        pde_latex = r"\frac{\partial^2 u}{\partial t^2} = c^2 \frac{\partial^2 u}{\partial x^2}, \quad 0 < x < \pi,\; t > 0"
        bc_ic_latex = r"u(0,t)=u(\pi,t)=0, \quad u_t(x,0)=0, \quad \text{pluck at } x=\pi/3"
        modal_solution_latex = r"u(x,t) = \sum_{n=1}^{N} \frac{9\sin(n\pi/3)}{n^2\pi^2} \cos(nct)\sin(nx)"
        for n in range(1, n_terms + 1):
            c0 = (9.0 * math.sin(n * math.pi / 3.0)) / ((n ** 2) * (math.pi ** 2))
            tf = math.cos(n * c_param * t_val)
            modal_weights.append(
                PdeModalItem(
                    n=n,
                    initial_coeff=round(c0, 6),
                    current_coeff=round(c0 * tf, 6),
                    temporal_factor=round(tf, 6),
                )
            )
    elif pde_id == "wave_standing":
        pde_title = "1D Wave Equation — Two-Mode Harmonic Beat"
        pde_latex = r"\frac{\partial^2 u}{\partial t^2} = c^2 \frac{\partial^2 u}{\partial x^2}, \quad 0 < x < \pi,\; t > 0"
        bc_ic_latex = r"u(0,t)=u(\pi,t)=0, \quad u(x,0)=\sin(x)+0.45\sin(3x), \; u_t(x,0)=0"
        modal_solution_latex = r"u(x,t) = \cos(ct)\sin(x) + 0.45\cos(3ct)\sin(3x)"
        for n in range(1, n_terms + 1):
            c0 = 1.0 if n == 1 else (0.45 if n == 3 else 0.0)
            tf = math.cos(n * c_param * t_val)
            modal_weights.append(
                PdeModalItem(
                    n=n,
                    initial_coeff=round(c0, 6),
                    current_coeff=round(c0 * tf, 6),
                    temporal_factor=round(tf, 6),
                )
            )
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported pde_id: {pde_id}")

    u_initial: list[float] = []
    u_current: list[float] = []
    for xv in x_grid:
        s0 = sum(m.initial_coeff * math.sin(m.n * xv) for m in modal_weights)
        st = sum(m.current_coeff * math.sin(m.n * xv) for m in modal_weights)
        u_initial.append(round(s0, 5))
        u_current.append(round(st, 5))

    modal_energy = 0.5 * math.pi * sum(m.current_coeff ** 2 for m in modal_weights)

    return PdeSolutionResult(
        pde_id=pde_id,
        pde_title=pde_title,
        pde_latex=pde_latex,
        bc_ic_latex=bc_ic_latex,
        modal_solution_latex=modal_solution_latex,
        x_grid=[round(v, 5) for v in x_grid],
        u_initial=u_initial,
        u_current=u_current,
        modal_weights=modal_weights,
        modal_energy=round(modal_energy, 6),
    )


@router.post("/analyze", response_model=FourierPdeResponse)
async def analyze_fourier_and_pde(req: FourierPdeRequest, request: Request) -> FourierPdeResponse:
    return await request.app.state.workers.run("fourier", req, request)


def _analyze_fourier_and_pde(req: FourierPdeRequest) -> FourierPdeResponse:
    fourier_res = _compute_fourier(req.waveform_id, req.n_terms)
    pde_res = _compute_pde(req.pde_id, req.diffusivity_or_speed, req.t_val, req.n_terms)
    return FourierPdeResponse(fourier=fourier_res, pde=pde_res)
