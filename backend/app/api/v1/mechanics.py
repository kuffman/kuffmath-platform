from __future__ import annotations

import math
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field
import sympy as sp

router = APIRouter(prefix="/mechanics", tags=["Cambridge 9709 M1 Mechanics"])

MechanicsScenarioId = Literal["inclined_plane", "pulley_system", "projectile_2d"]
PulleyModeId = Literal["table_hanging", "atwood_vertical"]
MotionStateId = Literal[
    "accelerating_up",
    "accelerating_down",
    "equilibrium",
    "liftoff",
    "descending_m2",
    "ascending_m2",
]

G_VAL = 9.8


class MechanicsAnalyzeRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    scenario_id: MechanicsScenarioId = Field(default="inclined_plane")
    # Inclined plane parameters
    mass_kg: float = Field(default=5.0, ge=0.5, le=50.0)
    incline_deg: float = Field(default=30.0, ge=0.0, le=75.0)
    mu: float = Field(default=0.25, ge=0.0, le=1.5)
    pull_force_n: float = Field(default=35.0, ge=0.0, le=500.0)
    pull_angle_deg: float = Field(default=15.0, ge=0.0, le=60.0)
    # Pulley parameters
    pulley_mode: PulleyModeId = Field(default="table_hanging")
    mass1_kg: float = Field(default=4.0, ge=0.5, le=50.0)
    mass2_kg: float = Field(default=6.0, ge=0.5, le=50.0)
    # Projectile parameters
    launch_speed: float = Field(default=25.0, ge=1.0, le=100.0)
    launch_angle_deg: float = Field(default=40.0, ge=0.0, le=89.0)
    initial_height: float = Field(default=0.0, ge=0.0, le=100.0)
    # Shared evaluation time (seconds) and gravitational acceleration
    eval_time_s: float = Field(default=1.5, ge=0.0, le=20.0)
    gravity: float = Field(default=G_VAL, ge=1.0, le=30.0)


class InclinedPlaneResult(BaseModel):
    mass_kg: float
    incline_deg: float
    mu: float
    pull_force_n: float
    pull_angle_deg: float
    eval_time_s: float
    weight_n: float
    weight_parallel_n: float
    weight_perp_n: float
    pull_parallel_n: float
    pull_perp_n: float
    normal_reaction_n: float
    limiting_friction_n: float
    friction_force_n: float
    net_force_n: float
    acceleration_ms2: float
    velocity_at_t_ms: float
    displacement_at_t_m: float
    motion_state: MotionStateId
    motion_verdict: str
    perp_equation_latex: str
    parallel_equation_latex: str
    friction_equation_latex: str
    kinematics_latex: str


class PulleySystemResult(BaseModel):
    pulley_mode: PulleyModeId
    mass1_kg: float
    mass2_kg: float
    incline_deg: float
    mu: float
    eval_time_s: float
    normal_reaction_n: float
    limiting_friction_n: float
    friction_force_n: float
    acceleration_ms2: float
    tension_n: float
    pulley_force_n: float
    velocity_at_t_ms: float
    displacement_at_t_m: float
    motion_state: MotionStateId
    motion_verdict: str
    eq_m1_latex: str
    eq_m2_latex: str
    system_solution_latex: str
    pulley_force_latex: str


class ProjectileResult(BaseModel):
    launch_speed: float
    launch_angle_deg: float
    initial_height: float
    eval_time_s: float
    clamped_time_s: float
    ux_ms: float
    uy_ms: float
    time_of_flight_s: float
    range_m: float
    max_height_m: float
    time_to_peak_s: float
    x_at_t_m: float
    y_at_t_m: float
    vx_at_t_ms: float
    vy_at_t_ms: float
    speed_at_t_ms: float
    velocity_angle_deg: float
    trajectory_latex: str
    parametric_latex: str
    key_metrics_latex: str
    trajectory_points: list[list[float]]


class MechanicsAnalyzeResponse(BaseModel):
    scenario_id: MechanicsScenarioId
    g_ms2: float
    inclined_plane: InclinedPlaneResult | None = None
    pulley_system: PulleySystemResult | None = None
    projectile_2d: ProjectileResult | None = None


def _fmt(val: float, digits: int = 2) -> str:
    cleaned = 0.0 if abs(val) < 1e-9 else val
    return f"{cleaned:.{digits}f}"


def _solve_inclined_plane(req: MechanicsAnalyzeRequest) -> InclinedPlaneResult:
    m = req.mass_kg
    theta_deg = req.incline_deg
    alpha_deg = req.pull_angle_deg
    mu = req.mu
    p_force = req.pull_force_n
    t = req.eval_time_s
    g = req.gravity

    theta = math.radians(theta_deg)
    alpha = math.radians(alpha_deg)

    weight = m * g
    w_par = weight * math.sin(theta)
    w_perp = weight * math.cos(theta)
    p_par = p_force * math.cos(alpha)
    p_perp = p_force * math.sin(alpha)

    raw_normal = w_perp - p_perp
    if raw_normal < -1e-6:
        normal = 0.0
        f_max = 0.0
        f_fric = 0.0
        net_par = p_par - w_par
        acc = net_par / m
        state: MotionStateId = "liftoff"
        verdict = (
            f"Liftoff: P sin({alpha_deg:.0f}°) = {_fmt(p_perp)} N exceeds "
            f"mg cos({theta_deg:.0f}°) = {_fmt(w_perp)} N, so R = 0 N."
        )
        perp_ltx = (
            rf"R = \max\left(0,\, {_fmt(m)}({_fmt(g, 2)})\cos {theta_deg:.0f}^\circ - "
            rf"{_fmt(p_force)}\sin {alpha_deg:.0f}^\circ\right) = 0\,\text{{N}}"
        )
        par_ltx = (
            rf"P\cos\alpha - mg\sin\theta = ma \implies "
            rf"{_fmt(p_par)} - {_fmt(w_par)} = {_fmt(m)}a \implies a = {_fmt(acc, 3)}\,\text{{m s}}^{{-2}}"
        )
    else:
        normal = max(0.0, raw_normal)
        f_max = mu * normal
        f_drive = p_par - w_par

        if f_drive > f_max + 1e-6:
            f_fric = -f_max
            net_par = f_drive - f_max
            acc = net_par / m
            state = "accelerating_up"
            verdict = (
                f"Accelerating up the plane: driving force ({_fmt(f_drive)} N) exceeds "
                f"limiting friction F_max = {_fmt(f_max)} N."
            )
            par_ltx = (
                rf"P\cos\alpha - mg\sin\theta - F_{{\max}} = ma \implies "
                rf"{_fmt(p_par)} - {_fmt(w_par)} - {_fmt(f_max)} = {_fmt(m)}a \implies "
                rf"a = {_fmt(acc, 3)}\,\text{{m s}}^{{-2}}"
            )
        elif f_drive < -f_max - 1e-6:
            f_fric = f_max
            net_par = f_drive + f_max
            acc = net_par / m
            state = "accelerating_down"
            verdict = (
                f"Accelerating down the plane: down-slope gravity ({_fmt(w_par)} N) overcomes "
                f"pull ({_fmt(p_par)} N) + F_max ({_fmt(f_max)} N)."
            )
            par_ltx = (
                rf"P\cos\alpha - mg\sin\theta + F_{{\max}} = ma \implies "
                rf"{_fmt(p_par)} - {_fmt(w_par)} + {_fmt(f_max)} = {_fmt(m)}a \implies "
                rf"a = {_fmt(acc, 3)}\,\text{{m s}}^{{-2}}"
            )
        else:
            f_fric = -f_drive
            net_par = 0.0
            acc = 0.0
            state = "equilibrium"
            verdict = (
                f"Equilibrium (at rest): |P cos α − mg sin θ| = {_fmt(abs(f_drive))} N ≤ "
                f"F_max = {_fmt(f_max)} N."
            )
            par_ltx = (
                rf"P\cos\alpha - mg\sin\theta + F_r = 0 \implies "
                rf"F_r = {_fmt(f_fric)}\,\text{{N}}, \quad a = 0\,\text{{m s}}^{{-2}}"
            )

        perp_ltx = (
            rf"R + P\sin\alpha = mg\cos\theta \implies "
            rf"R = {_fmt(w_perp)} - {_fmt(p_perp)} = {_fmt(normal)}\,\text{{N}}"
        )

    fric_ltx = (
        rf"F_{{\max}} = \mu R = {_fmt(mu, 2)} \times {_fmt(normal)} = {_fmt(f_max)}\,\text{{N}}, \quad "
        rf"F_r = {_fmt(f_fric)}\,\text{{N}}"
    )

    vel_t = acc * t
    disp_t = 0.5 * acc * (t ** 2)
    kin_ltx = (
        rf"u = 0,\; t = {_fmt(t, 2)}\,\text{{s}} \implies "
        rf"v = at = {_fmt(vel_t, 3)}\,\text{{m s}}^{{-1}}, \quad "
        rf"s = \tfrac{{1}}{{2}}at^2 = {_fmt(disp_t, 3)}\,\text{{m}}"
    )

    return InclinedPlaneResult(
        mass_kg=round(m, 3),
        incline_deg=round(theta_deg, 2),
        mu=round(mu, 3),
        pull_force_n=round(p_force, 2),
        pull_angle_deg=round(alpha_deg, 2),
        eval_time_s=round(t, 2),
        weight_n=round(weight, 4),
        weight_parallel_n=round(w_par, 4),
        weight_perp_n=round(w_perp, 4),
        pull_parallel_n=round(p_par, 4),
        pull_perp_n=round(p_perp, 4),
        normal_reaction_n=round(normal, 4),
        limiting_friction_n=round(f_max, 4),
        friction_force_n=round(f_fric, 4),
        net_force_n=round(net_par, 4),
        acceleration_ms2=round(acc, 4),
        velocity_at_t_ms=round(vel_t, 4),
        displacement_at_t_m=round(disp_t, 4),
        motion_state=state,
        motion_verdict=verdict,
        perp_equation_latex=perp_ltx,
        parallel_equation_latex=par_ltx,
        friction_equation_latex=fric_ltx,
        kinematics_latex=kin_ltx,
    )


def _solve_pulley_system(req: MechanicsAnalyzeRequest) -> PulleySystemResult:
    m1 = req.mass1_kg
    m2 = req.mass2_kg
    theta_deg = req.incline_deg
    mu = req.mu
    t = req.eval_time_s
    g = req.gravity

    if req.pulley_mode == "atwood_vertical":
        normal = 0.0
        f_max = 0.0
        f_fric = 0.0
        acc = ((m2 - m1) * g) / (m1 + m2)
        tension = (2.0 * m1 * m2 * g) / (m1 + m2)
        pulley_force = 2.0 * tension

        if acc > 1e-6:
            state: MotionStateId = "descending_m2"
            verdict = f"m₂ ({_fmt(m2, 1)} kg) > m₁ ({_fmt(m1, 1)} kg): m₂ accelerates downward at {_fmt(acc, 3)} m s⁻²."
            eq_m1 = rf"T - m_1 g = m_1 a \implies T - {_fmt(m1 * g)} = {_fmt(m1)}a"
            eq_m2 = rf"m_2 g - T = m_2 a \implies {_fmt(m2 * g)} - T = {_fmt(m2)}a"
        elif acc < -1e-6:
            state = "ascending_m2"
            verdict = f"m₁ ({_fmt(m1, 1)} kg) > m₂ ({_fmt(m2, 1)} kg): m₁ descends and m₂ ascends at {_fmt(abs(acc), 3)} m s⁻²."
            eq_m1 = rf"m_1 g - T = m_1 |a| \implies {_fmt(m1 * g)} - T = {_fmt(m1)}|a|"
            eq_m2 = rf"T - m_2 g = m_2 |a| \implies T - {_fmt(m2 * g)} = {_fmt(m2)}|a|"
        else:
            state = "equilibrium"
            verdict = f"Balanced Atwood system: m₁ = m₂ = {_fmt(m1, 1)} kg, so a = 0 and T = {_fmt(tension)} N."
            eq_m1 = rf"T - m_1 g = 0 \implies T = {_fmt(tension)}\,\text{{N}}"
            eq_m2 = rf"m_2 g - T = 0 \implies T = {_fmt(tension)}\,\text{{N}}"

        sys_ltx = (
            rf"a = \frac{{(m_2 - m_1)g}}{{m_1 + m_2}} = {_fmt(acc, 3)}\,\text{{m s}}^{{-2}}, \quad "
            rf"T = \frac{{2m_1 m_2 g}}{{m_1 + m_2}} = {_fmt(tension)}\,\text{{N}}"
        )
        pulley_ltx = rf"F_{{\text{{pulley}}}} = 2T = {_fmt(pulley_force)}\,\text{{N}}\;\text{{(vertically downward)}}"
    else:
        theta = math.radians(theta_deg)
        normal = m1 * g * math.cos(theta)
        f_max = mu * normal
        w1_par = m1 * g * math.sin(theta)
        w2 = m2 * g
        f_drive = w2 - w1_par

        if f_drive > f_max + 1e-6:
            f_fric = -f_max
            acc = (f_drive - f_max) / (m1 + m2)
            tension = m2 * (g - acc)
            state = "descending_m2"
            verdict = (
                f"m₂ descends at {_fmt(acc, 3)} m s⁻² while m₁ slides up the "
                f"{theta_deg:.0f}° plane against friction F_max = {_fmt(f_max)} N."
            )
            eq_m1 = (
                rf"T - m_1 g\sin{theta_deg:.0f}^\circ - F_{{\max}} = m_1 a \implies "
                rf"T - {_fmt(w1_par)} - {_fmt(f_max)} = {_fmt(m1)}a"
            )
            eq_m2 = rf"m_2 g - T = m_2 a \implies {_fmt(w2)} - T = {_fmt(m2)}a"
        elif f_drive < -f_max - 1e-6:
            f_fric = f_max
            acc = (f_drive + f_max) / (m1 + m2)
            tension = m2 * (g - acc)
            state = "ascending_m2"
            verdict = (
                f"m₁ slides down the {theta_deg:.0f}° slope at {_fmt(abs(acc), 3)} m s⁻², "
                f"pulling m₂ upward."
            )
            eq_m1 = (
                rf"m_1 g\sin{theta_deg:.0f}^\circ - T - F_{{\max}} = m_1 |a| \implies "
                rf"{_fmt(w1_par)} - T - {_fmt(f_max)} = {_fmt(m1)}|a|"
            )
            eq_m2 = rf"T - m_2 g = m_2 |a| \implies T - {_fmt(w2)} = {_fmt(m2)}|a|"
        else:
            f_fric = -f_drive
            acc = 0.0
            tension = w2
            state = "equilibrium"
            verdict = (
                f"System in equilibrium: |m₂g − m₁g sin {theta_deg:.0f}°| = {_fmt(abs(f_drive))} N ≤ "
                f"F_max = {_fmt(f_max)} N."
            )
            eq_m1 = rf"T - m_1 g\sin{theta_deg:.0f}^\circ + F_r = 0 \implies F_r = {_fmt(f_fric)}\,\text{{N}}"
            eq_m2 = rf"m_2 g - T = 0 \implies T = {_fmt(tension)}\,\text{{N}}"

        half_interior_rad = math.radians((90.0 - theta_deg) / 2.0)
        pulley_force = 2.0 * tension * math.cos(half_interior_rad)
        sys_ltx = (
            rf"a = {_fmt(acc, 3)}\,\text{{m s}}^{{-2}}, \quad "
            rf"T = {_fmt(tension)}\,\text{{N}}, \quad "
            rf"F_{{\max}} = {_fmt(f_max)}\,\text{{N}}"
        )
        pulley_ltx = (
            rf"F_{{\text{{pulley}}}} = 2T\cos\!\left(\frac{{90^\circ - {theta_deg:.0f}^\circ}}{{2}}\right) = "
            rf"{_fmt(pulley_force)}\,\text{{N}}"
        )

    vel_t = abs(acc) * t
    disp_t = 0.5 * abs(acc) * (t ** 2)

    return PulleySystemResult(
        pulley_mode=req.pulley_mode,
        mass1_kg=round(m1, 3),
        mass2_kg=round(m2, 3),
        incline_deg=round(theta_deg, 2),
        mu=round(mu, 3),
        eval_time_s=round(t, 2),
        normal_reaction_n=round(normal, 4),
        limiting_friction_n=round(f_max, 4),
        friction_force_n=round(f_fric, 4),
        acceleration_ms2=round(acc, 4),
        tension_n=round(tension, 4),
        pulley_force_n=round(pulley_force, 4),
        velocity_at_t_ms=round(vel_t, 4),
        displacement_at_t_m=round(disp_t, 4),
        motion_state=state,
        motion_verdict=verdict,
        eq_m1_latex=eq_m1,
        eq_m2_latex=eq_m2,
        system_solution_latex=sys_ltx,
        pulley_force_latex=pulley_ltx,
    )


def _solve_projectile_2d(req: MechanicsAnalyzeRequest) -> ProjectileResult:
    u = req.launch_speed
    theta_deg = req.launch_angle_deg
    h0 = req.initial_height
    g = req.gravity
    theta = math.radians(theta_deg)

    ux = u * math.cos(theta)
    uy = u * math.sin(theta)

    discriminant = max(0.0, uy ** 2 + 2.0 * g * h0)
    t_flight = (uy + math.sqrt(discriminant)) / g
    horiz_range = ux * t_flight
    t_peak = uy / g
    max_height = h0 + (uy ** 2) / (2.0 * g)

    t_clamped = min(max(0.0, req.eval_time_s), t_flight)
    x_t = ux * t_clamped
    y_t = max(0.0, h0 + uy * t_clamped - 0.5 * g * (t_clamped ** 2))
    vx_t = ux
    vy_t = uy - g * t_clamped
    speed_t = math.hypot(vx_t, vy_t)
    vel_angle_deg = math.degrees(math.atan2(vy_t, vx_t))

    x_sym = sp.Symbol("x", real=True)
    tan_val = sp.Float(math.tan(theta), 4)
    quad_coeff = sp.Float(g / (2.0 * (ux ** 2)), 5)
    y_expr = sp.Float(h0, 4) + tan_val * x_sym - quad_coeff * (x_sym ** 2)
    traj_ltx = rf"y = {sp.latex(sp.nsimplify(y_expr, tolerance=1e-4) if theta_deg in (0.0, 30.0, 45.0, 60.0) else y_expr)}"

    param_ltx = (
        rf"x(t) = ({_fmt(u, 1)}\cos {theta_deg:.0f}^\circ)\,t = {_fmt(ux)}t, \quad "
        rf"y(t) = {_fmt(h0, 1)} + ({_fmt(u, 1)}\sin {theta_deg:.0f}^\circ)\,t - {_fmt(0.5 * g, 2)}t^2"
    )
    metrics_ltx = (
        rf"T = {_fmt(t_flight, 3)}\,\text{{s}}, \quad "
        rf"R = {_fmt(horiz_range)}\,\text{{m}}, \quad "
        rf"H_{{\max}} = {_fmt(max_height)}\,\text{{m}}"
    )

    n_samples = 64
    points: list[list[float]] = []
    for idx in range(n_samples + 1):
        ts = (t_flight * idx) / n_samples if t_flight > 0 else 0.0
        px = ux * ts
        py = max(0.0, h0 + uy * ts - 0.5 * g * (ts ** 2))
        points.append([round(px, 3), round(py, 3)])

    return ProjectileResult(
        launch_speed=round(u, 2),
        launch_angle_deg=round(theta_deg, 2),
        initial_height=round(h0, 2),
        eval_time_s=round(req.eval_time_s, 2),
        clamped_time_s=round(t_clamped, 3),
        ux_ms=round(ux, 4),
        uy_ms=round(uy, 4),
        time_of_flight_s=round(t_flight, 4),
        range_m=round(horiz_range, 4),
        max_height_m=round(max_height, 4),
        time_to_peak_s=round(t_peak, 4),
        x_at_t_m=round(x_t, 4),
        y_at_t_m=round(y_t, 4),
        vx_at_t_ms=round(vx_t, 4),
        vy_at_t_ms=round(vy_t, 4),
        speed_at_t_ms=round(speed_t, 4),
        velocity_angle_deg=round(vel_angle_deg, 2),
        trajectory_latex=traj_ltx,
        parametric_latex=param_ltx,
        key_metrics_latex=metrics_ltx,
        trajectory_points=points,
    )


@router.post("/analyze", response_model=MechanicsAnalyzeResponse)
async def analyze_mechanics(
    payload: MechanicsAnalyzeRequest, request: Request
) -> MechanicsAnalyzeResponse:
    return await request.app.state.workers.run("mechanics", payload, request)


def _analyze_mechanics(payload: MechanicsAnalyzeRequest) -> MechanicsAnalyzeResponse:
    """Evaluate Cambridge 9709 Paper 4 (Mechanics 1) 2D forces & kinematics."""
    if payload.scenario_id == "inclined_plane":
        return MechanicsAnalyzeResponse(
            scenario_id="inclined_plane",
            g_ms2=payload.gravity,
            inclined_plane=_solve_inclined_plane(payload),
        )
    if payload.scenario_id == "pulley_system":
        return MechanicsAnalyzeResponse(
            scenario_id="pulley_system",
            g_ms2=payload.gravity,
            pulley_system=_solve_pulley_system(payload),
        )
    return MechanicsAnalyzeResponse(
        scenario_id="projectile_2d",
        g_ms2=payload.gravity,
        projectile_2d=_solve_projectile_2d(payload),
    )
