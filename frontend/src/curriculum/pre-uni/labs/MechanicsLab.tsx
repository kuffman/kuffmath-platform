import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Compass, Gauge, Pause, Play, RotateCcw, Sliders, Target } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { analyzeMechanics } from "@/services/casApi";
import type {
  InclinedPlaneResult,
  MechanicsAnalyzeResponse,
  MechanicsScenarioId,
  ProjectileResult,
  PulleyModeId,
  PulleySystemResult,
} from "@/types/math";

type ExtendedScenarioId =
  | MechanicsScenarioId
  | "kinematics_1d"
  | "collisions_1d"
  | "work_energy_power";

function fmt(val: number, dp = 2): string {
  if (!Number.isFinite(val)) return "0";
  const rounded = Math.abs(val) < 1e-9 ? 0 : Number(val.toFixed(dp));
  return String(rounded);
}

function ArrowMarkerDefs() {
  return (
    <defs>
      <marker id="vec-blue" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="var(--svg-blue, #2563eb)" />
      </marker>
      <marker id="vec-emerald" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="var(--svg-green, #059669)" />
      </marker>
      <marker id="vec-rose" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="var(--svg-red, #e11d48)" />
      </marker>
      <marker id="vec-amber" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="var(--svg-amber, #d97706)" />
      </marker>
      <marker id="vec-violet" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="var(--svg-violet, #7c3aed)" />
      </marker>
    </defs>
  );
}

// ---------- Client-side instant physics engines (60 fps playback + offline fallback) ----------

function computeInclinedPlane(
  m: number,
  thetaDeg: number,
  mu: number,
  pForce: number,
  alphaDeg: number,
  t: number,
  g: number,
): InclinedPlaneResult {
  const theta = (thetaDeg * Math.PI) / 180;
  const alpha = (alphaDeg * Math.PI) / 180;
  const weight = m * g;
  const wPar = weight * Math.sin(theta);
  const wPerp = weight * Math.cos(theta);
  const pPar = pForce * Math.cos(alpha);
  const pPerp = pForce * Math.sin(alpha);
  const rawNormal = wPerp - pPerp;

  let normal = 0;
  let fMax = 0;
  let fFric = 0;
  let netPar = 0;
  let acc = 0;
  let state: InclinedPlaneResult["motion_state"] = "equilibrium";
  let verdict = "";
  let perpLtx = "";
  let parLtx = "";

  if (rawNormal < -1e-6) {
    netPar = pPar - wPar;
    acc = netPar / m;
    state = "liftoff";
    verdict = `Liftoff: P sin(${thetaDeg.toFixed(0)}°) = ${fmt(pPerp)} N exceeds mg cos(${thetaDeg.toFixed(0)}°) = ${fmt(wPerp)} N, so R = 0 N.`;
    perpLtx = `R = \\max\\left(0,\\, ${fmt(m)}(${fmt(g, 2)})\\cos ${thetaDeg.toFixed(0)}^\\circ - ${fmt(pForce)}\\sin ${alphaDeg.toFixed(0)}^\\circ\\right) = 0\\,\\text{N}`;
    parLtx = `P\\cos\\alpha - mg\\sin\\theta = ma \\implies ${fmt(pPar)} - ${fmt(wPar)} = ${fmt(m)}a \\implies a = ${fmt(acc, 3)}\\,\\text{m s}^{-2}`;
  } else {
    normal = Math.max(0, rawNormal);
    fMax = mu * normal;
    const fDrive = pPar - wPar;
    if (fDrive > fMax + 1e-6) {
      fFric = -fMax;
      netPar = fDrive - fMax;
      acc = netPar / m;
      state = "accelerating_up";
      verdict = `Accelerating up the plane: driving force (${fmt(fDrive)} N) exceeds limiting friction F_max = ${fmt(fMax)} N.`;
      parLtx = `P\\cos\\alpha - mg\\sin\\theta - F_{\\max} = ma \\implies ${fmt(pPar)} - ${fmt(wPar)} - ${fmt(fMax)} = ${fmt(m)}a \\implies a = ${fmt(acc, 3)}\\,\\text{m s}^{-2}`;
    } else if (fDrive < -fMax - 1e-6) {
      fFric = fMax;
      netPar = fDrive + fMax;
      acc = netPar / m;
      state = "accelerating_down";
      verdict = `Accelerating down the plane: down-slope weight (${fmt(wPar)} N) overcomes pull (${fmt(pPar)} N) + F_max (${fmt(fMax)} N).`;
      parLtx = `P\\cos\\alpha - mg\\sin\\theta + F_{\\max} = ma \\implies ${fmt(pPar)} - ${fmt(wPar)} + ${fmt(fMax)} = ${fmt(m)}a \\implies a = ${fmt(acc, 3)}\\,\\text{m s}^{-2}`;
    } else {
      fFric = -fDrive;
      state = "equilibrium";
      verdict = `Equilibrium (at rest): |P cos α − mg sin θ| = ${fmt(Math.abs(fDrive))} N ≤ F_max = ${fmt(fMax)} N.`;
      parLtx = `P\\cos\\alpha - mg\\sin\\theta + F_r = 0 \\implies F_r = ${fmt(fFric)}\\,\\text{N},\\quad a = 0\\,\\text{m s}^{-2}`;
    }
    perpLtx = `R + P\\sin\\alpha = mg\\cos\\theta \\implies R = ${fmt(wPerp)} - ${fmt(pPerp)} = ${fmt(normal)}\\,\\text{N}`;
  }

  const velT = acc * t;
  const dispT = 0.5 * acc * t * t;
  return {
    mass_kg: m,
    incline_deg: thetaDeg,
    mu,
    pull_force_n: pForce,
    pull_angle_deg: alphaDeg,
    eval_time_s: t,
    weight_n: weight,
    weight_parallel_n: wPar,
    weight_perp_n: wPerp,
    pull_parallel_n: pPar,
    pull_perp_n: pPerp,
    normal_reaction_n: normal,
    limiting_friction_n: fMax,
    friction_force_n: fFric,
    net_force_n: netPar,
    acceleration_ms2: acc,
    velocity_at_t_ms: velT,
    displacement_at_t_m: dispT,
    motion_state: state,
    motion_verdict: verdict,
    perp_equation_latex: perpLtx,
    parallel_equation_latex: parLtx,
    friction_equation_latex: `F_{\\max} = \\mu R = ${fmt(mu, 2)} \\times ${fmt(normal)} = ${fmt(fMax)}\\,\\text{N},\\quad F_r = ${fmt(fFric)}\\,\\text{N}`,
    kinematics_latex: `u = 0,\\; t = ${fmt(t, 2)}\\,\\text{s} \\implies v = at = ${fmt(velT, 2)}\\,\\text{m s}^{-1},\\quad s = \\tfrac{1}{2}at^2 = ${fmt(dispT, 2)}\\,\\text{m}`,
  };
}

function computePulleySystem(
  mode: PulleyModeId,
  m1: number,
  m2: number,
  thetaDeg: number,
  mu: number,
  t: number,
  g: number,
): PulleySystemResult {
  let normal = 0;
  let fMax = 0;
  let fFric = 0;
  let acc = 0;
  let tension = 0;
  let pulleyForce = 0;
  let state: PulleySystemResult["motion_state"] = "equilibrium";
  let verdict = "";
  let eq1 = "";
  let eq2 = "";
  let sysLtx = "";
  let pulleyLtx = "";

  if (mode === "atwood_vertical") {
    acc = ((m2 - m1) * g) / (m1 + m2);
    tension = (2 * m1 * m2 * g) / (m1 + m2);
    pulleyForce = 2 * tension;
    if (acc > 1e-6) {
      state = "descending_m2";
      verdict = `m₂ (${fmt(m2, 1)} kg) > m₁ (${fmt(m1, 1)} kg): m₂ accelerates downward at ${fmt(acc, 3)} m s⁻².`;
      eq1 = `T - m_1 g = m_1 a \\implies T - ${fmt(m1 * g)} = ${fmt(m1)}a`;
      eq2 = `m_2 g - T = m_2 a \\implies ${fmt(m2 * g)} - T = ${fmt(m2)}a`;
    } else if (acc < -1e-6) {
      state = "ascending_m2";
      verdict = `m₁ (${fmt(m1, 1)} kg) > m₂ (${fmt(m2, 1)} kg): m₁ descends and m₂ rises at ${fmt(Math.abs(acc), 3)} m s⁻².`;
      eq1 = `m_1 g - T = m_1 |a| \\implies ${fmt(m1 * g)} - T = ${fmt(m1)}|a|`;
      eq2 = `T - m_2 g = m_2 |a| \\implies T - ${fmt(m2 * g)} = ${fmt(m2)}|a|`;
    } else {
      state = "equilibrium";
      verdict = `Balanced Atwood machine: m₁ = m₂ = ${fmt(m1, 1)} kg → a = 0, T = ${fmt(tension)} N.`;
      eq1 = `T - m_1 g = 0 \\implies T = ${fmt(tension)}\\,\\text{N}`;
      eq2 = `m_2 g - T = 0 \\implies T = ${fmt(tension)}\\,\\text{N}`;
    }
    sysLtx = `a = \\frac{(m_2 - m_1)g}{m_1 + m_2} = ${fmt(acc, 3)}\\,\\text{m s}^{-2},\\quad T = \\frac{2m_1 m_2 g}{m_1 + m_2} = ${fmt(tension)}\\,\\text{N}`;
    pulleyLtx = `F_{\\text{pulley}} = 2T = ${fmt(pulleyForce)}\\,\\text{N}`;
  } else {
    const theta = (thetaDeg * Math.PI) / 180;
    normal = m1 * g * Math.cos(theta);
    fMax = mu * normal;
    const w1Par = m1 * g * Math.sin(theta);
    const w2 = m2 * g;
    const fDrive = w2 - w1Par;
    if (fDrive > fMax + 1e-6) {
      fFric = -fMax;
      acc = (fDrive - fMax) / (m1 + m2);
      tension = m2 * (g - acc);
      state = "descending_m2";
      verdict = `m₂ descends at ${fmt(acc, 3)} m s⁻² while m₁ slides up the ${thetaDeg.toFixed(0)}° plane against friction F_max = ${fmt(fMax)} N.`;
      eq1 = `T - m_1 g\\sin${thetaDeg.toFixed(0)}^\\circ - F_{\\max} = m_1 a \\implies T - ${fmt(w1Par)} - ${fmt(fMax)} = ${fmt(m1)}a`;
      eq2 = `m_2 g - T = m_2 a \\implies ${fmt(w2)} - T = ${fmt(m2)}a`;
    } else if (fDrive < -fMax - 1e-6) {
      fFric = fMax;
      acc = (fDrive + fMax) / (m1 + m2);
      tension = m2 * (g - acc);
      state = "ascending_m2";
      verdict = `m₁ slides down the ${thetaDeg.toFixed(0)}° slope at ${fmt(Math.abs(acc), 3)} m s⁻², pulling m₂ upward.`;
      eq1 = `m_1 g\\sin${thetaDeg.toFixed(0)}^\\circ - T - F_{\\max} = m_1 |a| \\implies ${fmt(w1Par)} - T - ${fmt(fMax)} = ${fmt(m1)}|a|`;
      eq2 = `T - m_2 g = m_2 |a| \\implies T - ${fmt(w2)} = ${fmt(m2)}|a|`;
    } else {
      fFric = -fDrive;
      acc = 0;
      tension = w2;
      state = "equilibrium";
      verdict = `System in equilibrium: |m₂g − m₁g sin ${thetaDeg.toFixed(0)}°| = ${fmt(Math.abs(fDrive))} N ≤ F_max = ${fmt(fMax)} N.`;
      eq1 = `T - m_1 g\\sin${thetaDeg.toFixed(0)}^\\circ + F_r = 0 \\implies F_r = ${fmt(fFric)}\\,\\text{N}`;
      eq2 = `m_2 g - T = 0 \\implies T = ${fmt(tension)}\\,\\text{N}`;
    }
    const halfInt = (((90 - thetaDeg) / 2) * Math.PI) / 180;
    pulleyForce = 2 * tension * Math.cos(halfInt);
    sysLtx = `a = ${fmt(acc, 3)}\\,\\text{m s}^{-2},\\quad T = ${fmt(tension)}\\,\\text{N},\\quad F_{\\max} = ${fmt(fMax)}\\,\\text{N}`;
    pulleyLtx = `F_{\\text{pulley}} = 2T\\cos\\!\\left(\\frac{90^\\circ - ${thetaDeg.toFixed(0)}^\\circ}{2}\\right) = ${fmt(pulleyForce)}\\,\\text{N}`;
  }

  return {
    pulley_mode: mode,
    mass1_kg: m1,
    mass2_kg: m2,
    incline_deg: thetaDeg,
    mu,
    eval_time_s: t,
    normal_reaction_n: normal,
    limiting_friction_n: fMax,
    friction_force_n: fFric,
    acceleration_ms2: acc,
    tension_n: tension,
    pulley_force_n: pulleyForce,
    velocity_at_t_ms: Math.abs(acc) * t,
    displacement_at_t_m: 0.5 * Math.abs(acc) * t * t,
    motion_state: state,
    motion_verdict: verdict,
    eq_m1_latex: eq1,
    eq_m2_latex: eq2,
    system_solution_latex: sysLtx,
    pulley_force_latex: pulleyLtx,
  };
}

function computeProjectile(
  u: number,
  thetaDeg: number,
  h0: number,
  t: number,
  g: number,
): ProjectileResult {
  const theta = (thetaDeg * Math.PI) / 180;
  const ux = u * Math.cos(theta);
  const uy = u * Math.sin(theta);
  const disc = Math.max(0, uy * uy + 2 * g * h0);
  const tFlight = (uy + Math.sqrt(disc)) / g;
  const range = ux * tFlight;
  const tPeak = uy / g;
  const maxHeight = h0 + (uy * uy) / (2 * g);
  const tc = Math.min(Math.max(0, t), tFlight);
  const xt = ux * tc;
  const yt = Math.max(0, h0 + uy * tc - 0.5 * g * tc * tc);
  const vxt = ux;
  const vyt = uy - g * tc;
  const speed = Math.hypot(vxt, vyt);
  const velAng = (Math.atan2(vyt, vxt) * 180) / Math.PI;
  const pts: number[][] = [];
  for (let i = 0; i <= 64; i++) {
    const ts = (tFlight * i) / 64;
    pts.push([ux * ts, Math.max(0, h0 + uy * ts - 0.5 * g * ts * ts)]);
  }
  const quad = ux > 1e-6 ? g / (2 * ux * ux) : 0;
  return {
    launch_speed: u,
    launch_angle_deg: thetaDeg,
    initial_height: h0,
    eval_time_s: t,
    clamped_time_s: tc,
    ux_ms: ux,
    uy_ms: uy,
    time_of_flight_s: tFlight,
    range_m: range,
    max_height_m: maxHeight,
    time_to_peak_s: tPeak,
    x_at_t_m: xt,
    y_at_t_m: yt,
    vx_at_t_ms: vxt,
    vy_at_t_ms: vyt,
    speed_at_t_ms: speed,
    velocity_angle_deg: velAng,
    trajectory_latex: `y = ${fmt(h0, 1)} + ${fmt(Math.tan(theta), 3)}x - ${fmt(quad, 4)}x^2`,
    parametric_latex: `x(t) = ${fmt(ux)}t,\\quad y(t) = ${fmt(h0, 1)} + ${fmt(uy)}t - ${fmt(0.5 * g, 2)}t^2`,
    key_metrics_latex: `T = ${fmt(tFlight, 3)}\\,\\text{s},\\quad R = ${fmt(range)}\\,\\text{m},\\quad H_{\\max} = ${fmt(maxHeight)}\\,\\text{m}`,
    trajectory_points: pts,
  };
}

interface MechanicsChallenge {
  id: string;
  scenario: ExtendedScenarioId;
  title: string;
  prompt: string;
  hint: string;
  check: (ctx: {
    ip: InclinedPlaneResult;
    ps: PulleySystemResult;
    kinU: number;
    kinA: number;
    kinT: number;
    colE: number;
    colM1: number;
    colM2: number;
    wepSpeed: number;
    wepVMax: number;
  }) => boolean;
}

const CHALLENGES: MechanicsChallenge[] = [
  {
    id: "ip-eq",
    scenario: "inclined_plane",
    title: "Limiting Friction Balance",
    prompt: "On the 30° slope, adjust Pull Force P or friction μ so the block is held in static equilibrium (a = 0) with P > 0.",
    hint: "Set P cos α within F_max of mg sin θ (for m = 5 kg, g = 10, θ = 30°, mg sin 30° = 25 N).",
    check: ({ ip }) => ip.motion_state === "equilibrium" && ip.pull_force_n > 0 && ip.incline_deg >= 20,
  },
  {
    id: "ps-up",
    scenario: "pulley_system",
    title: "Reverse the Pulley Motion",
    prompt: "Make mass m₁ pull m₂ UPWARD (ascending m₂) by adjusting the masses or slope.",
    hint: "In Atwood mode, set m₁ > m₂. On a slope, make m₁ g sin θ exceed m₂ g + F_max.",
    check: ({ ps }) => ps.motion_state === "ascending_m2",
  },
  {
    id: "kin-rev",
    scenario: "kinematics_1d",
    title: "Direction Reversal Split Area",
    prompt: "Create a 1D motion where the particle reverses direction before t so that Total Distance strictly exceeds |Displacement|.",
    hint: "Give u and a opposite signs (e.g. u = −6 m/s, a = +3 m/s²) with t > −u/a.",
    check: ({ kinU, kinA, kinT }) => kinA !== 0 && -kinU / kinA > 0.1 && -kinU / kinA < kinT - 0.1,
  },
  {
    id: "col-coal",
    scenario: "collisions_1d",
    title: "Perfect Coalescence (Paper 4.3)",
    prompt: "Set coefficient of restitution e = 0 so the carts coalesce into a single combined mass after impact.",
    hint: "Drag the restitution slider e all the way to 0.00 (inelastic coalescence).",
    check: ({ colE }) => colE <= 0.01,
  },
  {
    id: "wep-vmax",
    scenario: "work_energy_power",
    title: "Reach Terminal Speed (P = Fv)",
    prompt: "Adjust speed v close to v_max (within 1.5 m/s) so driving force P/v balances resistance + mg sin θ and a ≈ 0.",
    hint: "Watch v_max = P / (R_f + mg sin θ) and slide v near that value.",
    check: ({ wepSpeed, wepVMax }) => Math.abs(wepSpeed - wepVMax) <= 1.5,
  },
];

export function MechanicsLab() {
  const [scenario, setScenario] = useState<ExtendedScenarioId>("inclined_plane");
  const [gravity, setGravity] = useState<number>(10);

  // Inclined Plane controls
  const [massKg, setMassKg] = useState<number>(5);
  const [inclineDeg, setInclineDeg] = useState<number>(30);
  const [mu, setMu] = useState<number>(0.25);
  const [pullForce, setPullForce] = useState<number>(45);
  const [pullAngleDeg, setPullAngleDeg] = useState<number>(15);

  // Pulley controls
  const [pulleyMode, setPulleyMode] = useState<PulleyModeId>("table_hanging");
  const [mass1Kg, setMass1Kg] = useState<number>(4);
  const [mass2Kg, setMass2Kg] = useState<number>(6);

  // Projectile controls
  const [launchSpeed, setLaunchSpeed] = useState<number>(25);
  const [launchAngleDeg, setLaunchAngleDeg] = useState<number>(40);
  const [initialHeight, setInitialHeight] = useState<number>(0);

  // 4.2 1D Kinematics controls
  const [kinU, setKinU] = useState<number>(-4);
  const [kinA, setKinA] = useState<number>(2);

  // 4.3 1D Collisions controls
  const [colM1, setColM1] = useState<number>(3);
  const [colU1, setColU1] = useState<number>(6);
  const [colM2, setColM2] = useState<number>(2);
  const [colU2, setColU2] = useState<number>(-2);
  const [colE, setColE] = useState<number>(0);

  // 4.5 Work-Energy-Power controls
  const [wepMass, setWepMass] = useState<number>(1000);
  const [wepPowerKw, setWepPowerKw] = useState<number>(30);
  const [wepResist, setWepResist] = useState<number>(400);
  const [wepSlopeDeg, setWepSlopeDeg] = useState<number>(5);
  const [wepSpeed, setWepSpeed] = useState<number>(12);

  // Shared animation & playback state
  const [evalTimeS, setEvalTimeS] = useState<number>(1.5);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMult, setSpeedMult] = useState<number>(1);
  const [showComponents, setShowComponents] = useState<boolean>(true);
  const [showHint, setShowHint] = useState<boolean>(false);

  // Optional SymPy symbolic enrichment (never blocks 60 fps playback)
  const [sympyData, setSympyData] = useState<MechanicsAnalyzeResponse | null>(null);
  const [sympyStatus, setSympyStatus] = useState<"idle" | "syncing" | "live" | "local">("local");

  const maxTimeForScenario = useMemo(() => {
    if (scenario === "projectile_2d") {
      const pj = computeProjectile(launchSpeed, launchAngleDeg, initialHeight, 0, gravity);
      return Math.max(0.5, Number(pj.time_of_flight_s.toFixed(2)));
    }
    if (scenario === "kinematics_1d") return 6;
    if (scenario === "collisions_1d") return 4;
    if (scenario === "work_energy_power") return 5;
    return 4;
  }, [scenario, launchSpeed, launchAngleDeg, initialHeight, gravity]);

  // Instant 60 fps client-side calculations
  const ip = useMemo(
    () => computeInclinedPlane(massKg, inclineDeg, mu, pullForce, pullAngleDeg, evalTimeS, gravity),
    [massKg, inclineDeg, mu, pullForce, pullAngleDeg, evalTimeS, gravity],
  );
  const ps = useMemo(
    () => computePulleySystem(pulleyMode, mass1Kg, mass2Kg, inclineDeg, mu, evalTimeS, gravity),
    [pulleyMode, mass1Kg, mass2Kg, inclineDeg, mu, evalTimeS, gravity],
  );
  const pj = useMemo(
    () => computeProjectile(launchSpeed, launchAngleDeg, initialHeight, evalTimeS, gravity),
    [launchSpeed, launchAngleDeg, initialHeight, evalTimeS, gravity],
  );

  // Debounced SymPy verification ONLY on physical parameter changes (not during animation ticks)
  useEffect(() => {
    if (
      scenario !== "inclined_plane" &&
      scenario !== "pulley_system" &&
      scenario !== "projectile_2d"
    ) {
      setSympyData(null);
      setSympyStatus("local");
      return;
    }
    let active = true;
    setSympyStatus("syncing");
    const timer = window.setTimeout(() => {
      analyzeMechanics({
        scenario_id: scenario,
        mass_kg: massKg,
        incline_deg: inclineDeg,
        mu,
        pull_force_n: pullForce,
        pull_angle_deg: pullAngleDeg,
        pulley_mode: pulleyMode,
        mass1_kg: mass1Kg,
        mass2_kg: mass2Kg,
        launch_speed: launchSpeed,
        launch_angle_deg: launchAngleDeg,
        initial_height: initialHeight,
        eval_time_s: 1.5,
        gravity,
      })
        .then((res) => {
          if (active) {
            setSympyData(res);
            setSympyStatus("live");
          }
        })
        .catch(() => {
          if (active) {
            setSympyData(null);
            setSympyStatus("local");
          }
        });
    }, 260);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    scenario,
    gravity,
    massKg,
    inclineDeg,
    mu,
    pullForce,
    pullAngleDeg,
    pulleyMode,
    mass1Kg,
    mass2Kg,
    launchSpeed,
    launchAngleDeg,
    initialHeight,
  ]);

  // Smooth 60 fps requestAnimationFrame animation loop
  const lastFrameRef = useRef<number>(0);
  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = 0;
      return;
    }
    let rafId = 0;
    const tick = (ts: number) => {
      if (!lastFrameRef.current) lastFrameRef.current = ts;
      const dt = Math.min((ts - lastFrameRef.current) / 1000, 0.05) * speedMult;
      lastFrameRef.current = ts;
      setEvalTimeS((prev) => {
        const next = prev + dt;
        if (next >= maxTimeForScenario) {
          setIsPlaying(false);
          return maxTimeForScenario;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speedMult, maxTimeForScenario]);

  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (evalTimeS >= maxTimeForScenario - 0.03) setEvalTimeS(0);
      setIsPlaying(true);
    }
  };

  // Derived values for scenarios 4, 5, 6
  const kinV = kinU + kinA * evalTimeS;
  const kinS = kinU * evalTimeS + 0.5 * kinA * evalTimeS * evalTimeS;
  const kinTurn = kinA !== 0 && -kinU / kinA > 0 && -kinU / kinA < evalTimeS ? -kinU / kinA : null;
  const kinDist =
    kinTurn === null
      ? Math.abs(kinS)
      : Math.abs(kinU * kinTurn + 0.5 * kinA * kinTurn * kinTurn) +
        Math.abs(kinS - (kinU * kinTurn + 0.5 * kinA * kinTurn * kinTurn));

  const colPBefore = colM1 * colU1 + colM2 * colU2;
  const colV1 = (colM1 * colU1 + colM2 * colU2 - colM2 * colE * (colU1 - colU2)) / (colM1 + colM2);
  const colV2 = (colM1 * colU1 + colM2 * colU2 + colM1 * colE * (colU1 - colU2)) / (colM1 + colM2);
  const colKEBefore = 0.5 * colM1 * colU1 * colU1 + 0.5 * colM2 * colU2 * colU2;
  const colKEAfter = 0.5 * colM1 * colV1 * colV1 + 0.5 * colM2 * colV2 * colV2;
  const colKELoss = Math.max(0, colKEBefore - colKEAfter);

  const wepPowerW = wepPowerKw * 1000;
  const wepSin = Math.sin((wepSlopeDeg * Math.PI) / 180);
  const wepGravitySlope = wepMass * gravity * wepSin;
  const wepTotalResist = wepResist + wepGravitySlope;
  const wepDrivingF = wepPowerW / Math.max(wepSpeed, 0.5);
  const wepAcc = (wepDrivingF - wepTotalResist) / wepMass;
  const wepVMax = wepTotalResist > 1e-6 ? wepPowerW / wepTotalResist : 99;

  const activeChallenge = CHALLENGES.find((c) => c.scenario === scenario) ?? null;
  const challengePassed = activeChallenge
    ? activeChallenge.check({
        ip,
        ps,
        kinU,
        kinA,
        kinT: evalTimeS,
        colE,
        colM1,
        colM2,
        wepSpeed,
        wepVMax,
      })
    : false;

  const handleReset = () => {
    setIsPlaying(false);
    if (scenario === "inclined_plane") {
      setMassKg(5);
      setInclineDeg(30);
      setMu(0.25);
      setPullForce(45);
      setPullAngleDeg(15);
      setEvalTimeS(1.5);
    } else if (scenario === "pulley_system") {
      setPulleyMode("table_hanging");
      setMass1Kg(4);
      setMass2Kg(6);
      setInclineDeg(0);
      setMu(0.2);
      setEvalTimeS(1.2);
    } else if (scenario === "projectile_2d") {
      setLaunchSpeed(25);
      setLaunchAngleDeg(40);
      setInitialHeight(0);
      setEvalTimeS(1.5);
    } else if (scenario === "kinematics_1d") {
      setKinU(-4);
      setKinA(2);
      setEvalTimeS(4);
    } else if (scenario === "collisions_1d") {
      setColM1(3);
      setColU1(6);
      setColM2(2);
      setColU2(-2);
      setColE(0);
      setEvalTimeS(2.4);
    } else {
      setWepMass(1000);
      setWepPowerKw(30);
      setWepResist(400);
      setWepSlopeDeg(5);
      setWepSpeed(12);
      setEvalTimeS(2.0);
    }
  };

  const ipLatex = sympyData?.inclined_plane ?? ip;
  const psLatex = sympyData?.pulley_system ?? ps;
  const pjLatex = sympyData?.projectile_2d ?? pj;

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
                <Compass size={13} />
                <span>Cambridge A-Level (9709 Paper 4 · M1)</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                g =
                {([10, 9.8, 9.81] as const).map((gOpt) => (
                  <button
                    key={gOpt}
                    type="button"
                    aria-pressed={gravity === gOpt}
                    onClick={() => setGravity(gOpt)}
                    className={`rounded-md px-1.5 py-0.5 transition ${
                      gravity === gOpt
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {gOpt}
                  </button>
                ))}
                m s⁻²
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {sympyStatus === "live"
                  ? "• SymPy CAS synced"
                  : sympyStatus === "syncing"
                  ? "• Syncing SymPy…"
                  : "• Live client engine"}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-950">
              Interactive Mechanics &amp; Motion Studio (g = {gravity} m s⁻²)
            </h2>
            <p className="text-xs text-slate-500">
              Play real-time 60 fps simulations of forces, pulleys, kinematics, momentum collisions, energy &amp; power, and 2D projectiles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "inclined_plane", label: "1. Inclined Plane" },
                { id: "pulley_system", label: "2. Pulleys" },
                { id: "projectile_2d", label: "3. Projectiles" },
                { id: "kinematics_1d", label: "4. 1D Kinematics" },
                { id: "collisions_1d", label: "5. Momentum" },
                { id: "work_energy_power", label: "6. Energy & Power" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={scenario === tab.id}
                onClick={() => {
                  setIsPlaying(false);
                  setShowHint(false);
                  setScenario(tab.id);
                  setEvalTimeS(tab.id === "kinematics_1d" ? 4 : tab.id === "collisions_1d" ? 2.4 : 1.5);
                }}
                className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  scenario === tab.id
                    ? "border-slate-900 bg-slate-900 text-white shadow-2xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              <Sliders size={14} />
              Physical Parameters
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={12} />
              Reset
            </button>
          </div>

          {scenario === "inclined_plane" && (
            <div className="space-y-3 text-xs">
              <SliderControl label="Block Mass (m)" value={`${massKg.toFixed(1)} kg`} min={1} max={25} step={0.5} num={massKg} onChange={setMassKg} />
              <SliderControl label="Plane Inclination (θ)" value={`${inclineDeg.toFixed(0)}°`} min={0} max={60} step={1} num={inclineDeg} onChange={setInclineDeg} />
              <SliderControl label="Coefficient of Friction (μ)" value={mu.toFixed(2)} min={0} max={1} step={0.05} num={mu} onChange={setMu} />
              <SliderControl label="Applied Pull Force (P)" value={`${pullForce.toFixed(0)} N`} min={0} max={180} step={1} num={pullForce} onChange={setPullForce} />
              <SliderControl label="Pull Angle above Plane (α)" value={`${pullAngleDeg.toFixed(0)}°`} min={0} max={55} step={1} num={pullAngleDeg} onChange={setPullAngleDeg} />
              <label className="flex items-center gap-2 pt-1 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={showComponents}
                  onChange={(e) => setShowComponents(e.target.checked)}
                  className="rounded accent-slate-900"
                />
                Show weight components (mg sin θ, mg cos θ)
              </label>
            </div>
          )}

          {scenario === "pulley_system" && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={pulleyMode === "table_hanging"}
                  onClick={() => setPulleyMode("table_hanging")}
                  className={`rounded-lg border px-2 py-1.5 font-semibold ${
                    pulleyMode === "table_hanging"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  Table / Slope + Hanging
                </button>
                <button
                  type="button"
                  aria-pressed={pulleyMode === "atwood_vertical"}
                  onClick={() => setPulleyMode("atwood_vertical")}
                  className={`rounded-lg border px-2 py-1.5 font-semibold ${
                    pulleyMode === "atwood_vertical"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  Vertical Atwood
                </button>
              </div>
              <SliderControl label="Mass m₁" value={`${mass1Kg.toFixed(1)} kg`} min={1} max={20} step={0.5} num={mass1Kg} onChange={setMass1Kg} />
              <SliderControl label="Mass m₂ (hanging)" value={`${mass2Kg.toFixed(1)} kg`} min={1} max={20} step={0.5} num={mass2Kg} onChange={setMass2Kg} />
              {pulleyMode === "table_hanging" && (
                <>
                  <SliderControl label="Slope Angle (θ)" value={`${inclineDeg.toFixed(0)}°`} min={0} max={50} step={1} num={inclineDeg} onChange={setInclineDeg} />
                  <SliderControl label="Coefficient of Friction (μ)" value={mu.toFixed(2)} min={0} max={1} step={0.05} num={mu} onChange={setMu} />
                </>
              )}
            </div>
          )}

          {scenario === "projectile_2d" && (
            <div className="space-y-3 text-xs">
              <SliderControl label="Launch Speed (u)" value={`${launchSpeed.toFixed(0)} m/s`} min={5} max={50} step={1} num={launchSpeed} onChange={setLaunchSpeed} />
              <SliderControl label="Launch Angle (θ)" value={`${launchAngleDeg.toFixed(0)}°`} min={5} max={85} step={1} num={launchAngleDeg} onChange={setLaunchAngleDeg} />
              <SliderControl label="Initial Height (h₀)" value={`${initialHeight.toFixed(0)} m`} min={0} max={40} step={1} num={initialHeight} onChange={setInitialHeight} />
              <label className="flex items-center gap-2 pt-1 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={showComponents}
                  onChange={(e) => setShowComponents(e.target.checked)}
                  className="rounded accent-slate-900"
                />
                Show velocity components (vₓ constant, vᵧ varying)
              </label>
            </div>
          )}

          {scenario === "kinematics_1d" && (
            <div className="space-y-3 text-xs">
              <SliderControl label="Initial Velocity (u)" value={`${kinU.toFixed(1)} m/s`} min={-10} max={10} step={0.5} num={kinU} onChange={setKinU} />
              <SliderControl label="Constant Acceleration (a)" value={`${kinA.toFixed(1)} m/s²`} min={-6} max={6} step={0.5} num={kinA} onChange={setKinA} />
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button type="button" onClick={() => { setIsPlaying(false); setKinU(2); setKinA(2); setEvalTimeS(4); }} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-700 hover:bg-white">Speeding up</button>
                <button type="button" onClick={() => { setIsPlaying(false); setKinU(-4); setKinA(2); setEvalTimeS(4); }} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-700 hover:bg-white">Reversal (s = 0)</button>
                <button type="button" onClick={() => { setIsPlaying(false); setKinU(9); setKinA(-3); setEvalTimeS(5); }} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-semibold text-slate-700 hover:bg-white">Overshoot &amp; return</button>
              </div>
            </div>
          )}

          {scenario === "collisions_1d" && (
            <div className="space-y-3 text-xs">
              <SliderControl label="Cart A Mass (m₁)" value={`${colM1.toFixed(1)} kg`} min={1} max={10} step={0.5} num={colM1} onChange={setColM1} />
              <SliderControl label="Cart A Initial Velocity (u₁)" value={`${colU1.toFixed(1)} m/s`} min={1} max={10} step={0.5} num={colU1} onChange={setColU1} />
              <SliderControl label="Cart B Mass (m₂)" value={`${colM2.toFixed(1)} kg`} min={1} max={10} step={0.5} num={colM2} onChange={setColM2} />
              <SliderControl label="Cart B Initial Velocity (u₂)" value={`${colU2.toFixed(1)} m/s`} min={-8} max={4} step={0.5} num={colU2} onChange={setColU2} />
              <SliderControl label="Restitution (e: 0=coalesce, 1=elastic)" value={colE.toFixed(2)} min={0} max={1} step={0.05} num={colE} onChange={setColE} />
            </div>
          )}

          {scenario === "work_energy_power" && (
            <div className="space-y-3 text-xs">
              <SliderControl label="Vehicle Mass (m)" value={`${wepMass} kg`} min={500} max={2500} step={100} num={wepMass} onChange={setWepMass} />
              <SliderControl label="Engine Power (P)" value={`${wepPowerKw} kW`} min={10} max={100} step={5} num={wepPowerKw} onChange={setWepPowerKw} />
              <SliderControl label="Resistance Force (R_f)" value={`${wepResist} N`} min={100} max={1500} step={50} num={wepResist} onChange={setWepResist} />
              <SliderControl label="Hill Incline (θ)" value={`${wepSlopeDeg}°`} min={0} max={15} step={1} num={wepSlopeDeg} onChange={setWepSlopeDeg} />
              <SliderControl label="Current Speed (v)" value={`${wepSpeed.toFixed(1)} m/s`} min={2} max={45} step={0.5} num={wepSpeed} onChange={setWepSpeed} />
            </div>
          )}

          {/* Playback & Time Scrubber */}
          <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-center justify-between font-semibold text-slate-700">
              <span>Simulation Clock</span>
              <span className="font-mono text-sky-700">
                t = {evalTimeS.toFixed(2)} s / {maxTimeForScenario.toFixed(2)} s
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxTimeForScenario}
              step={0.02}
              value={Math.min(evalTimeS, maxTimeForScenario)}
              onChange={(e) => {
                setIsPlaying(false);
                setEvalTimeS(Number(e.target.value));
              }}
              className="w-full accent-sky-600"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                {isPlaying ? "Pause" : "Play Motion"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setEvalTimeS(0);
                }}
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                t = 0
              </button>
              <select
                aria-label="Playback speed"
                value={speedMult}
                onChange={(e) => setSpeedMult(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
                <option value={2}>2×</option>
              </select>
            </div>
          </div>
        </div>

        {/* Visualization + Equations Column */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              <Gauge size={14} />
              Live Animated Simulation &amp; Free-Body Forces
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
              {isPlaying ? "Running 60 fps" : "Interactive — click Play or scrub t"}
            </span>
          </div>

          {scenario === "inclined_plane" && (
            <div className="space-y-3">
              <InclinedPlaneSvg result={ip} showComponents={showComponents} />
              <EnergyBars
                items={[
                  { label: "Kinetic (½mv²)", value: 0.5 * ip.mass_kg * ip.velocity_at_t_ms ** 2, color: "bg-sky-500" },
                  {
                    label: "ΔGPE (mg Δh)",
                    value: Math.max(0, ip.mass_kg * gravity * ip.displacement_at_t_m * Math.sin((ip.incline_deg * Math.PI) / 180)),
                    color: "bg-emerald-500",
                  },
                  { label: "Friction Heat (|F_r·s|)", value: Math.abs(ip.friction_force_n * ip.displacement_at_t_m), color: "bg-amber-500" },
                ]}
              />
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[13px] font-medium text-sky-950">
                {ip.motion_verdict}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <StatBox label="Normal R" value={`${fmt(ip.normal_reaction_n)} N`} />
                <StatBox label="Acceleration a" value={`${fmt(ip.acceleration_ms2, 3)} m/s²`} />
                <StatBox label="v(t)" value={`${fmt(ip.velocity_at_t_ms, 2)} m/s`} />
                <StatBox label="s(t)" value={`${fmt(ip.displacement_at_t_m, 2)} m`} />
              </div>
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] text-slate-900">
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={ipLatex.perp_equation_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={ipLatex.friction_equation_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={ipLatex.parallel_equation_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={ip.kinematics_latex} /></div>
              </div>
            </div>
          )}

          {scenario === "pulley_system" && (
            <div className="space-y-3">
              <PulleySystemSvg result={ps} />
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[13px] font-medium text-sky-950">
                {ps.motion_verdict}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <StatBox label="Acceleration |a|" value={`${fmt(Math.abs(ps.acceleration_ms2), 3)} m/s²`} />
                <StatBox label="Tension T" value={`${fmt(ps.tension_n)} N`} />
                <StatBox label="Speed v(t)" value={`${fmt(ps.velocity_at_t_ms)} m/s`} />
                <StatBox label="Travel s(t)" value={`${fmt(ps.displacement_at_t_m)} m`} />
              </div>
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] text-slate-900">
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={psLatex.eq_m1_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={psLatex.eq_m2_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={psLatex.system_solution_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={psLatex.pulley_force_latex} /></div>
              </div>
            </div>
          )}

          {scenario === "projectile_2d" && (
            <div className="space-y-3">
              <ProjectileSvg result={pj} showComponents={showComponents} />
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <StatBox label="Position (x, y)" value={`(${fmt(pj.x_at_t_m, 1)}, ${fmt(pj.y_at_t_m, 1)}) m`} />
                <StatBox label="Speed |v(t)|" value={`${fmt(pj.speed_at_t_ms, 2)} m/s`} />
                <StatBox label="Range R" value={`${fmt(pj.range_m, 1)} m`} />
                <StatBox label="Max Height H" value={`${fmt(pj.max_height_m, 1)} m`} />
              </div>
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] text-slate-900">
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={pjLatex.parametric_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={pjLatex.trajectory_latex} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={pjLatex.key_metrics_latex} /></div>
              </div>
            </div>
          )}

          {scenario === "kinematics_1d" && (
            <div className="space-y-3">
              <Kinematics1DSvg u={kinU} a={kinA} tNow={evalTimeS} tMax={maxTimeForScenario} />
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <StatBox label="Velocity v(t)" value={`${fmt(kinV)} m/s`} />
                <StatBox label="Displacement s(t)" value={`${fmt(kinS)} m`} />
                <StatBox label="Total Distance" value={`${fmt(kinDist)} m`} />
                <StatBox label="Turning Time" value={kinTurn === null ? "None" : `${fmt(kinTurn)} s`} />
              </div>
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] text-slate-900">
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={`v(t) = u + at = ${fmt(kinU, 1)} + (${fmt(kinA, 1)})(${fmt(evalTimeS, 2)}) = ${fmt(kinV)}\\,\\text{m s}^{-1}`} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={`s(t) = ut + \\tfrac{1}{2}at^2 = ${fmt(kinS)}\\,\\text{m},\\quad \\text{Distance} = \\int_0^t |v(\\tau)|\\,d\\tau = ${fmt(kinDist)}\\,\\text{m}`} /></div>
              </div>
            </div>
          )}

          {scenario === "collisions_1d" && (
            <div className="space-y-3">
              <Collisions1DSvg
                m1={colM1}
                u1={colU1}
                m2={colM2}
                u2={colU2}
                v1={colV1}
                v2={colV2}
                tNow={evalTimeS}
                tImpact={1.6}
              />
              <EnergyBars
                items={[
                  { label: "Total KE Before", value: colKEBefore, color: "bg-sky-500" },
                  { label: "Total KE After", value: colKEAfter, color: "bg-emerald-500" },
                  { label: "KE Lost (Heat/Sound)", value: colKELoss, color: "bg-rose-500" },
                ]}
              />
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <StatBox label="p before = p after" value={`${fmt(colPBefore)} N s`} />
                <StatBox label="v₁ after" value={`${fmt(colV1)} m/s`} />
                <StatBox label="v₂ after" value={`${fmt(colV2)} m/s`} />
                <StatBox label="KE Lost" value={`${fmt(colKELoss)} J`} />
              </div>
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] text-slate-900">
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={`m_1 u_1 + m_2 u_2 = m_1 v_1 + m_2 v_2 \\implies ${fmt(colPBefore)} = ${fmt(colM1 * colV1 + colM2 * colV2)}\\,\\text{kg m s}^{-1}`} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={`e = \\frac{v_2 - v_1}{u_1 - u_2} = ${fmt(colE, 2)} \\implies v_1 = ${fmt(colV1)}\\,\\text{m s}^{-1},\\quad v_2 = ${fmt(colV2)}\\,\\text{m s}^{-1}`} /></div>
              </div>
            </div>
          )}

          {scenario === "work_energy_power" && (
            <div className="space-y-3">
              <WorkEnergyPowerSvg
                slopeDeg={wepSlopeDeg}
                speed={wepSpeed}
                drivingF={wepDrivingF}
                resistF={wepResist}
                weightSlope={wepGravitySlope}
                tNow={evalTimeS}
              />
              <EnergyBars
                items={[
                  { label: "Power vs Resistance (R_f·v)", value: (wepResist * wepSpeed) / 1000, color: "bg-amber-500", unit: "kW" },
                  { label: "Power Climbing (mg sin θ · v)", value: (wepGravitySlope * wepSpeed) / 1000, color: "bg-emerald-500", unit: "kW" },
                  { label: "Accelerating Power (ma·v)", value: Math.max(0, (wepMass * wepAcc * wepSpeed) / 1000), color: "bg-sky-500", unit: "kW" },
                ]}
              />
              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <StatBox label="Driving Force P/v" value={`${fmt(wepDrivingF, 0)} N`} />
                <StatBox label="Total Resistance" value={`${fmt(wepTotalResist, 0)} N`} />
                <StatBox label="Acceleration a" value={`${fmt(wepAcc, 2)} m/s²`} />
                <StatBox label="Max Speed v_max" value={`${fmt(wepVMax, 1)} m/s`} />
              </div>
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px] text-slate-900">
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={`F = \\frac{P}{v} = \\frac{${wepPowerW}}{${fmt(wepSpeed, 1)}} = ${fmt(wepDrivingF, 1)}\\,\\text{N}`} /></div>
                <div className="overflow-x-auto overflow-y-hidden py-0.5"><MathDisplay latex={`F - R_f - mg\\sin\\theta = ma \\implies a = ${fmt(wepAcc, 2)}\\,\\text{m s}^{-2},\\quad v_{\\max} = \\frac{P}{R_f + mg\\sin\\theta} = ${fmt(wepVMax, 1)}\\,\\text{m s}^{-1}`} /></div>
              </div>
            </div>
          )}

          {/* Guided Explore & Discover Challenge */}
          {activeChallenge && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                  <Target size={15} className="text-sky-600" />
                  Explore &amp; Discover: {activeChallenge.title}
                </span>
                {challengePassed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    <CheckCircle2 size={13} /> Verified!
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    {showHint ? "Hide Hint" : "Need a Hint?"}
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-slate-700">{activeChallenge.prompt}</p>
              {showHint && !challengePassed && (
                <p className="mt-1.5 font-medium text-sky-700">Hint: {activeChallenge.hint}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  num,
  onChange,
}: {
  label: string;
  value: string;
  min: number;
  max: number;
  step: number;
  num: number;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between font-medium">
        <span>{label}</span>
        <span className="font-mono font-semibold">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={num}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-slate-900"
      />
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-2">
      <div className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">{label}</div>
      <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">{value}</div>
    </div>
  );
}

function EnergyBars({
  items,
}: {
  items: { label: string; value: number; color: string; unit?: string }[];
}) {
  const maxVal = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-[11px] sm:grid-cols-3">
      {items.map((item) => {
        const pct = Math.min(100, Math.max(3, (Math.abs(item.value) / maxVal) * 100));
        return (
          <div key={item.label}>
            <div className="flex justify-between font-semibold text-slate-700">
              <span>{item.label}</span>
              <span className="font-mono">
                {fmt(item.value, 1)} {item.unit ?? "J"}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div className={`h-full rounded-full transition-all ${item.color}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- Animated SVG Visualizers ----------

function InclinedPlaneSvg({
  result,
  showComponents,
}: {
  result: InclinedPlaneResult;
  showComponents: boolean;
}) {
  const theta = (result.incline_deg * Math.PI) / 180;
  const alpha = (result.pull_angle_deg * Math.PI) / 180;
  const x0 = 42;
  const y0 = 232;
  const rampLen = 252;
  const x1 = x0 + rampLen * Math.cos(theta);
  const y1 = y0 - rampLen * Math.sin(theta);

  // Live block slide fraction along the ramp from s(t)
  const slideOffset = Math.max(-0.34, Math.min(0.32, result.displacement_at_t_m * 0.04));
  const frac = 0.5 + slideOffset;
  const baseX = x0 + frac * rampLen * Math.cos(theta);
  const baseY = y0 - frac * rampLen * Math.sin(theta);
  const nx = -Math.sin(theta);
  const ny = -Math.cos(theta);
  const tx = Math.cos(theta);
  const ty = -Math.sin(theta);

  const bx = baseX + 17 * nx;
  const by = baseY + 17 * ny;

  const rLen = Math.min(54, Math.max(18, result.normal_reaction_n * 0.8));
  const wLen = Math.min(58, Math.max(26, result.weight_n * 0.72));
  const pLen = Math.min(60, Math.max(0, result.pull_force_n * 0.62));
  const fLen = Math.abs(result.friction_force_n) > 0.2 ? Math.min(54, Math.max(24, Math.abs(result.friction_force_n) * 1.4)) : 0;
  const vLen = Math.max(-48, Math.min(48, result.velocity_at_t_ms * 4.2));

  // Anchor vectors cleanly at block perimeter so arrows never obscure the mass text
  const topX = bx + 16 * nx;
  const topY = by + 16 * ny;
  const frontX = bx + 22 * tx;
  const frontY = by + 22 * ty;
  const pullDirAngle = theta + alpha;
  const pxEnd = frontX + pLen * Math.cos(pullDirAngle);
  const pyEnd = frontY - pLen * Math.sin(pullDirAngle);
  const fSign = result.friction_force_n >= 0 ? 1 : -1;

  return (
    <svg
      viewBox="0 0 380 264"
      className="h-64 w-full rounded-xl border border-slate-200"
      style={{ background: "var(--svg-bg)" }}
    >
      <ArrowMarkerDefs />
      {/* Force Legend */}
      <g fontSize="9.5" fontWeight="700">
        <text x={12} y={18} fill="var(--svg-blue)">■ P pull</text>
        <text x={58} y={18} fill="var(--svg-green)">■ R normal</text>
        <text x={118} y={18} fill="var(--svg-red)">■ mg weight</text>
        <text x={182} y={18} fill="var(--svg-amber)">■ Fᵣ friction</text>
        <text x={246} y={18} fill="var(--svg-violet)">■ v(t) velocity</text>
      </g>

      <line x1={x0 - 12} y1={y0} x2={346} y2={y0} stroke="var(--svg-ramp-stroke)" strokeWidth="2" />
      <polygon
        points={`${x0},${y0} ${x1},${y1} ${x1},${y0}`}
        fill="var(--svg-ramp)"
        stroke="var(--svg-ramp-stroke)"
        strokeWidth="2"
      />
      <text x={x0 + 38} y={y0 - 7} fontSize="11" fill="var(--svg-ink)" fontWeight="700">
        θ = {result.incline_deg.toFixed(0)}°
      </text>

      {/* Start position tick on ramp */}
      <circle
        cx={x0 + 0.5 * rampLen * Math.cos(theta)}
        cy={y0 - 0.5 * rampLen * Math.sin(theta)}
        r={3}
        fill="var(--svg-muted)"
      />

      {/* Soft weight components behind block */}
      {showComponents && result.incline_deg > 0 && (
        <>
          <line
            x1={bx}
            y1={by}
            x2={bx - wLen * Math.cos(theta) * nx}
            y2={by - wLen * Math.cos(theta) * ny}
            stroke="var(--svg-red)"
            strokeOpacity={0.55}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <line
            x1={bx}
            y1={by}
            x2={bx - wLen * Math.sin(theta) * tx}
            y2={by - wLen * Math.sin(theta) * ty}
            stroke="var(--svg-red)"
            strokeOpacity={0.55}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        </>
      )}

      {/* Weight mg starting below block */}
      <line
        x1={bx}
        y1={by + 16}
        x2={bx}
        y2={by + 16 + wLen}
        stroke="var(--svg-red)"
        strokeWidth="2.3"
        markerEnd="url(#vec-rose)"
      />
      <text x={bx + 7} y={by + 14 + wLen} fontSize="11" fontWeight="700" fill="var(--svg-red)">
        mg
      </text>

      {/* Normal reaction R starting from top face */}
      {result.normal_reaction_n > 0.1 && (
        <>
          <line
            x1={topX}
            y1={topY}
            x2={topX + rLen * nx}
            y2={topY + rLen * ny}
            stroke="var(--svg-green)"
            strokeWidth="2.3"
            markerEnd="url(#vec-emerald)"
          />
          <text
            x={topX + (rLen + 11) * nx - 6}
            y={topY + (rLen + 11) * ny + 2}
            fontSize="11"
            fontWeight="700"
            fill="var(--svg-green)"
          >
            R
          </text>
        </>
      )}

      {/* Applied pull force P starting from front edge */}
      {result.pull_force_n > 0.5 && (
        <>
          <line
            x1={frontX}
            y1={frontY}
            x2={pxEnd}
            y2={pyEnd}
            stroke="var(--svg-blue)"
            strokeWidth="2.3"
            markerEnd="url(#vec-blue)"
          />
          <text x={pxEnd + 6} y={pyEnd + 3} fontSize="11" fontWeight="700" fill="var(--svg-blue)">
            P
          </text>
        </>
      )}

      {/* Friction F_r along ramp contact surface */}
      {fLen > 3 && (
        <>
          <line
            x1={baseX}
            y1={baseY}
            x2={baseX + fSign * fLen * tx}
            y2={baseY + fSign * fLen * ty}
            stroke="var(--svg-amber)"
            strokeWidth="2.4"
            markerEnd="url(#vec-amber)"
          />
          <text
            x={baseX + fSign * (fLen + 14) * tx - 6}
            y={baseY + fSign * (fLen + 14) * ty + 4}
            fontSize="11"
            fontWeight="700"
            fill="var(--svg-amber)"
          >
            Fᵣ
          </text>
        </>
      )}

      {/* Velocity vector cleanly above block */}
      {Math.abs(vLen) > 5 && (
        <>
          <line
            x1={bx + 36 * nx}
            y1={by + 36 * ny}
            x2={bx + 36 * nx + vLen * tx}
            y2={by + 36 * ny + vLen * ty}
            stroke="var(--svg-violet)"
            strokeWidth="2.2"
            markerEnd="url(#vec-violet)"
          />
          <text
            x={bx + 38 * nx + vLen * tx + (vLen >= 0 ? 6 : -26)}
            y={by + 38 * ny + vLen * ty + 3}
            fontSize="10.5"
            fontWeight="700"
            fill="var(--svg-violet)"
          >
            v(t)
          </text>
        </>
      )}

      {/* Block drawn last so mass label is 100% unobstructed */}
      <g transform={`translate(${bx}, ${by}) rotate(${-result.incline_deg})`}>
        <rect
          x={-23}
          y={-16}
          width={46}
          height={32}
          rx={5}
          fill="var(--svg-block-fill)"
          stroke="var(--svg-block-stroke)"
          strokeWidth="2"
        />
        <text x={0} y={4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--svg-ink)">
          {result.mass_kg} kg
        </text>
      </g>
    </svg>
  );
}

function PulleySystemSvg({ result }: { result: PulleySystemResult }) {
  const dir = result.acceleration_ms2 > 1e-6 ? 1 : result.acceleration_ms2 < -1e-6 ? -1 : 0;
  const shiftPx = Math.max(-44, Math.min(44, dir * result.displacement_at_t_m * 9));
  const spokeAngle = shiftPx * 3.2;

  if (result.pulley_mode === "atwood_vertical") {
    const y1 = 152 - shiftPx;
    const y2 = 152 + shiftPx;
    return (
      <svg
        viewBox="0 0 360 260"
        className="h-64 w-full rounded-xl border border-slate-200"
        style={{ background: "var(--svg-bg)" }}
      >
        <ArrowMarkerDefs />
        <line x1={120} y1={22} x2={240} y2={22} stroke="var(--svg-ramp-stroke)" strokeWidth="4" />
        <line x1={180} y1={22} x2={180} y2={58} stroke="var(--svg-ramp-stroke)" strokeWidth="3" />
        <g transform={`translate(180, 58) rotate(${spokeAngle})`}>
          <circle cx={0} cy={0} r={22} fill="var(--svg-ramp)" stroke="var(--svg-block-stroke)" strokeWidth="2.5" />
          <line x1={-18} y1={0} x2={18} y2={0} stroke="var(--svg-muted)" strokeWidth="1.6" />
          <line x1={0} y1={-18} x2={0} y2={18} stroke="var(--svg-muted)" strokeWidth="1.6" />
        </g>
        <line x1={158} y1={58} x2={158} y2={y1} stroke="var(--svg-ink)" strokeWidth="2" />
        <line x1={202} y1={58} x2={202} y2={y2} stroke="var(--svg-ink)" strokeWidth="2" />

        <rect x={134} y={y1} width={48} height={32} rx={5} fill="var(--svg-block-fill)" stroke="var(--svg-block-stroke)" strokeWidth="2" />
        <text x={158} y={y1 + 20} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-ink)">m₁ {result.mass1_kg}kg</text>
        <line x1={158} y1={y1} x2={158} y2={y1 - 34} stroke="var(--svg-green)" strokeWidth="2.2" markerEnd="url(#vec-emerald)" />
        <text x={141} y={y1 - 24} fontSize="11" fontWeight="700" fill="var(--svg-green)">T</text>
        <line x1={158} y1={y1 + 32} x2={158} y2={y1 + 64} stroke="var(--svg-red)" strokeWidth="2.2" markerEnd="url(#vec-rose)" />
        <text x={126} y={y1 + 60} fontSize="10.5" fontWeight="700" fill="var(--svg-red)">m₁g</text>

        <rect x={178} y={y2} width={48} height={32} rx={5} fill="var(--svg-block-fill)" stroke="var(--svg-block-stroke)" strokeWidth="2" />
        <text x={202} y={y2 + 20} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-ink)">m₂ {result.mass2_kg}kg</text>
        <line x1={202} y1={y2} x2={202} y2={y2 - 34} stroke="var(--svg-green)" strokeWidth="2.2" markerEnd="url(#vec-emerald)" />
        <text x={212} y={y2 - 24} fontSize="11" fontWeight="700" fill="var(--svg-green)">T</text>
        <line x1={202} y1={y2 + 32} x2={202} y2={y2 + 64} stroke="var(--svg-red)" strokeWidth="2.2" markerEnd="url(#vec-rose)" />
        <text x={212} y={y2 + 60} fontSize="10.5" fontWeight="700" fill="var(--svg-red)">m₂g</text>
      </svg>
    );
  }

  const theta = (result.incline_deg * Math.PI) / 180;
  const px = 245;
  const py = 74;
  const len = 188;
  const sx = px - len * Math.cos(theta);
  const sy = py + len * Math.sin(theta);
  const slideDist = Math.max(-52, Math.min(52, shiftPx * 1.15));
  const distFromPulley = 0.55 * len - slideDist;
  const bx = px - distFromPulley * Math.cos(theta) - 16 * Math.sin(theta);
  const by = py + distFromPulley * Math.sin(theta) - 16 * Math.cos(theta);
  const m2Y = 152 + slideDist * 0.85;
  const nx = -Math.sin(theta);
  const ny = -Math.cos(theta);
  const fSign = result.friction_force_n >= 0 ? 1 : -1;

  return (
    <svg
      viewBox="0 0 360 260"
      className="h-64 w-full rounded-xl border border-slate-200"
      style={{ background: "var(--svg-bg)" }}
    >
      <ArrowMarkerDefs />
      <polygon points={`${sx},${sy} ${px},${py} ${px},238 ${sx},238`} fill="var(--svg-ramp)" stroke="var(--svg-ramp-stroke)" strokeWidth="2" />
      <g transform={`translate(${px + 8}, ${py - 6}) rotate(${spokeAngle})`}>
        <circle cx={0} cy={0} r={12} fill="var(--svg-ramp)" stroke="var(--svg-block-stroke)" strokeWidth="2" />
        <line x1={-9} y1={0} x2={9} y2={0} stroke="var(--svg-muted)" strokeWidth="1.5" />
        <line x1={0} y1={-9} x2={0} y2={9} stroke="var(--svg-muted)" strokeWidth="1.5" />
      </g>

      <line x1={bx} y1={by} x2={px + 4} y2={py - 16} stroke="var(--svg-ink)" strokeWidth="2" />
      <line x1={px + 20} y1={py - 6} x2={px + 20} y2={m2Y} stroke="var(--svg-ink)" strokeWidth="2" />

      {/* Normal reaction R and friction F_r on slope block */}
      <line x1={bx + 14 * nx} y1={by + 14 * ny} x2={bx + 48 * nx} y2={by + 48 * ny} stroke="var(--svg-blue)" strokeWidth="2.1" markerEnd="url(#vec-blue)" />
      <text x={bx + 56 * nx - 4} y={by + 56 * ny + 2} fontSize="10.5" fontWeight="700" fill="var(--svg-blue)">R</text>
      {Math.abs(result.friction_force_n) > 0.2 && (
        <>
          <line
            x1={bx - 13 * nx}
            y1={by - 13 * ny}
            x2={bx - 13 * nx + fSign * 34 * Math.cos(theta)}
            y2={by - 13 * ny - fSign * 34 * Math.sin(theta)}
            stroke="var(--svg-amber)"
            strokeWidth="2.2"
            markerEnd="url(#vec-amber)"
          />
          <text
            x={bx - 13 * nx + fSign * 42 * Math.cos(theta)}
            y={by - 13 * ny - fSign * 42 * Math.sin(theta) + 10}
            fontSize="10.5"
            fontWeight="700"
            fill="var(--svg-amber)"
          >
            Fᵣ
          </text>
        </>
      )}

      <line x1={bx + 20 * Math.cos(theta)} y1={by - 20 * Math.sin(theta)} x2={bx + 54 * Math.cos(theta)} y2={by - 54 * Math.sin(theta)} stroke="var(--svg-green)" strokeWidth="2.2" markerEnd="url(#vec-emerald)" />
      <text x={bx + 56 * Math.cos(theta)} y={by - 56 * Math.sin(theta) - 5} fontSize="11" fontWeight="700" fill="var(--svg-green)">T</text>

      <g transform={`translate(${bx}, ${by}) rotate(${-result.incline_deg})`}>
        <rect x={-22} y={-14} width={44} height={28} rx={4} fill="var(--svg-block-fill)" stroke="var(--svg-block-stroke)" strokeWidth="2" />
        <text x={0} y={4} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-ink)">m₁ {result.mass1_kg}kg</text>
      </g>

      <rect x={px - 2} y={m2Y} width={44} height={30} rx={4} fill="var(--svg-block-fill)" stroke="var(--svg-block-stroke)" strokeWidth="2" />
      <text x={px + 20} y={m2Y + 19} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-ink)">m₂ {result.mass2_kg}kg</text>
      <line x1={px + 20} y1={m2Y} x2={px + 20} y2={m2Y - 34} stroke="var(--svg-green)" strokeWidth="2.2" markerEnd="url(#vec-emerald)" />
      <text x={px + 28} y={m2Y - 24} fontSize="11" fontWeight="700" fill="var(--svg-green)">T</text>
      <line x1={px + 20} y1={m2Y + 30} x2={px + 20} y2={m2Y + 62} stroke="var(--svg-red)" strokeWidth="2.2" markerEnd="url(#vec-rose)" />
      <text x={px + 28} y={m2Y + 58} fontSize="10.5" fontWeight="700" fill="var(--svg-red)">m₂g</text>
    </svg>
  );
}

function ProjectileSvg({
  result,
  showComponents,
}: {
  result: ProjectileResult;
  showComponents: boolean;
}) {
  const padL = 36;
  const padR = 24;
  const padT = 22;
  const padB = 30;
  const w = 360 - padL - padR;
  const h = 260 - padT - padB;
  const maxX = Math.max(10, result.range_m * 1.1);
  const maxY = Math.max(6, result.max_height_m * 1.2);
  const toSvgX = (x: number) => padL + (x / maxX) * w;
  const toSvgY = (y: number) => padT + h - (y / maxY) * h;

  const fullPts = result.trajectory_points.map(([px, py]) => `${toSvgX(px).toFixed(1)},${toSvgY(py).toFixed(1)}`).join(" ");
  const flownPts = result.trajectory_points
    .filter(([px]) => px <= result.x_at_t_m + 1e-4)
    .map(([px, py]) => `${toSvgX(px).toFixed(1)},${toSvgY(py).toFixed(1)}`)
    .join(" ");

  const curX = toSvgX(result.x_at_t_m);
  const curY = toSvgY(result.y_at_t_m);
  const vScale = 1.3;
  const vxEnd = curX + result.vx_at_t_ms * vScale;
  const vyEnd = curY - result.vy_at_t_ms * vScale;

  return (
    <svg
      viewBox="0 0 360 260"
      className="h-64 w-full rounded-xl border border-slate-200"
      style={{ background: "var(--svg-bg)" }}
    >
      <ArrowMarkerDefs />
      <line x1={padL} y1={padT + h} x2={padL + w} y2={padT + h} stroke="var(--svg-ramp-stroke)" strokeWidth="1.8" />
      <line x1={padL} y1={padT} x2={padL} y2={padT + h} stroke="var(--svg-ramp-stroke)" strokeWidth="1.8" />

      <polyline fill="none" stroke="var(--svg-muted)" strokeOpacity={0.55} strokeWidth="1.8" strokeDasharray="4 4" points={fullPts} />
      <polyline fill="none" stroke="var(--svg-ink)" strokeWidth="2.5" points={flownPts} />

      {showComponents && (
        <>
          <line x1={curX} y1={curY} x2={vxEnd} y2={curY} stroke="var(--svg-green)" strokeWidth="1.9" markerEnd="url(#vec-emerald)" />
          <text x={vxEnd + 4} y={curY + 12} fontSize="9.5" fontWeight="700" fill="var(--svg-green)">vₓ={fmt(result.vx_at_t_ms, 1)}</text>
          <line x1={curX} y1={curY} x2={curX} y2={vyEnd} stroke="var(--svg-red)" strokeWidth="1.9" markerEnd="url(#vec-rose)" />
          <text x={Math.max(padL + 2, curX - 42)} y={vyEnd + 3} fontSize="9.5" fontWeight="700" fill="var(--svg-red)">vᵧ={fmt(result.vy_at_t_ms, 1)}</text>
        </>
      )}

      <line x1={curX} y1={curY} x2={vxEnd} y2={vyEnd} stroke="var(--svg-blue)" strokeWidth="2.2" markerEnd="url(#vec-blue)" />
      <circle cx={curX} cy={curY} r={5.5} fill="var(--svg-blue)" stroke="var(--svg-block-fill)" strokeWidth="1.5" />
      <text x={padL + w - 62} y={padT + h + 18} fontSize="10" fontWeight="600" fill="var(--svg-muted)">x ({fmt(result.range_m, 1)} m)</text>
      <text x={6} y={padT + 10} fontSize="10" fontWeight="600" fill="var(--svg-muted)">y ({fmt(result.max_height_m, 1)} m)</text>
    </svg>
  );
}

function Kinematics1DSvg({ u, a, tNow, tMax }: { u: number; a: number; tNow: number; tMax: number }) {
  let minS = 0;
  let maxS = 0;
  for (let i = 0; i <= 40; i++) {
    const ts = (tMax * i) / 40;
    const sv = u * ts + 0.5 * a * ts * ts;
    minS = Math.min(minS, sv);
    maxS = Math.max(maxS, sv);
  }
  const sSpan = Math.max(4, maxS - minS);
  minS -= sSpan * 0.16;
  maxS += sSpan * 0.16;
  const trackX = (s: number) => 28 + ((s - minS) / (maxS - minS)) * 304;
  const curS = u * tNow + 0.5 * a * tNow * tNow;
  const curV = u + a * tNow;

  const vMax = Math.max(Math.abs(u), Math.abs(u + a * tMax), 4) * 1.15;
  const gx = (t: number) => 36 + (t / tMax) * 130;
  const gvy = (v: number) => 112 + ((vMax - v) / (2 * vMax)) * 116;
  const sx2 = (t: number) => 206 + (t / tMax) * 130;
  const ssy = (s: number) => 112 + ((maxS - s) / (maxS - minS)) * 116;

  const sPts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const ts = (tNow * i) / 40;
    sPts.push(`${sx2(ts).toFixed(1)},${ssy(u * ts + 0.5 * a * ts * ts).toFixed(1)}`);
  }

  return (
    <svg
      viewBox="0 0 360 260"
      className="h-64 w-full rounded-xl border border-slate-200"
      style={{ background: "var(--svg-bg)" }}
    >
      <ArrowMarkerDefs />
      <text x={14} y={18} fontSize="10" fontWeight="700" fill="var(--svg-ink)">1D Motion Track (strobe dots every 0.5 s)</text>
      <line x1={24} y1={66} x2={336} y2={66} stroke="var(--svg-ramp-stroke)" strokeWidth="2.5" />
      <line x1={trackX(0)} y1={28} x2={trackX(0)} y2={74} stroke="var(--svg-muted)" strokeDasharray="3 3" strokeWidth="1.2" />
      <text x={trackX(0)} y={84} textAnchor="middle" fontSize="9.5" fill="var(--svg-muted)">s = 0</text>
      {Array.from({ length: Math.floor(tNow / 0.5) + 1 }, (_, k) => {
        const ts = k * 0.5;
        const sv = u * ts + 0.5 * a * ts * ts;
        return <circle key={k} cx={trackX(sv)} cy={60} r={2.5} fill="var(--svg-ink)" opacity={0.55} />;
      })}
      <rect x={trackX(curS) - 12} y={48} width={24} height={14} rx={4} fill="var(--svg-blue)" stroke="var(--svg-block-stroke)" strokeWidth="1.5" />
      {Math.abs(curV) > 0.3 && (
        <line
          x1={trackX(curS)}
          y1={40}
          x2={trackX(curS) + Math.max(-45, Math.min(45, curV * 4))}
          y2={40}
          stroke="var(--svg-green)"
          strokeWidth="2.2"
          markerEnd="url(#vec-emerald)"
        />
      )}

      <text x={101} y={104} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-ink)">v–t (Signed Area = Δs)</text>
      <line x1={36} y1={gvy(0)} x2={166} y2={gvy(0)} stroke="var(--svg-ramp-stroke)" strokeWidth="1.2" />
      <line x1={36} y1={112} x2={36} y2={228} stroke="var(--svg-ramp-stroke)" strokeWidth="1.2" />
      <polygon
        points={`${gx(0)},${gvy(0)} ${gx(0)},${gvy(u)} ${gx(tNow)},${gvy(curV)} ${gx(tNow)},${gvy(0)}`}
        fill={curV + u >= 0 ? "rgba(52,211,153,0.28)" : "rgba(251,191,36,0.32)"}
      />
      <line x1={gx(0)} y1={gvy(u)} x2={gx(tNow)} y2={gvy(curV)} stroke="var(--svg-blue)" strokeWidth="2.4" />
      <circle cx={gx(tNow)} cy={gvy(curV)} r={4} fill="var(--svg-blue)" />
      <text x={101} y={246} textAnchor="middle" fontSize="9.5" fill="var(--svg-muted)">t (0 – {tMax} s)</text>

      <text x={271} y={104} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-ink)">s–t (Gradient = v)</text>
      <line x1={206} y1={ssy(0)} x2={336} y2={ssy(0)} stroke="var(--svg-ramp-stroke)" strokeWidth="1.2" />
      <line x1={206} y1={112} x2={206} y2={228} stroke="var(--svg-ramp-stroke)" strokeWidth="1.2" />
      <polyline fill="none" stroke="var(--svg-ink)" strokeWidth="2.4" points={sPts.join(" ")} />
      <circle cx={sx2(tNow)} cy={ssy(curS)} r={4} fill="var(--svg-green)" />
      <text x={271} y={246} textAnchor="middle" fontSize="9.5" fill="var(--svg-muted)">t (0 – {tMax} s)</text>
    </svg>
  );
}

function Collisions1DSvg({
  m1,
  u1,
  m2,
  u2,
  v1,
  v2,
  tNow,
  tImpact,
}: {
  m1: number;
  u1: number;
  m2: number;
  u2: number;
  v1: number;
  v2: number;
  tNow: number;
  tImpact: number;
}) {
  const impactX = 180;
  const scale = 12;
  const collided = tNow >= tImpact;
  const dt = tNow - tImpact;
  const x1 = collided
    ? Math.max(38, Math.min(300, impactX - 24 + v1 * dt * scale))
    : Math.max(38, Math.min(impactX - 24, impactX - 24 + u1 * dt * scale));
  const x2 = collided
    ? Math.max(x1 + 48, Math.min(322, impactX + 24 + v2 * dt * scale))
    : Math.max(impactX + 24, Math.min(322, impactX + 24 + u2 * dt * scale));
  const curV1 = collided ? v1 : u1;
  const curV2 = collided ? v2 : u2;

  return (
    <svg
      viewBox="0 0 360 220"
      className="h-56 w-full rounded-xl border border-slate-200"
      style={{ background: "var(--svg-bg)" }}
    >
      <ArrowMarkerDefs />
      <text x={180} y={24} textAnchor="middle" fontSize="11" fontWeight="700" fill={collided ? "var(--svg-green)" : "var(--svg-ink)"}>
        {collided ? "POST-COLLISION (Momentum conserved)" : "PRE-COLLISION (Approaching impact)"}
      </text>
      <line x1={20} y1={154} x2={340} y2={154} stroke="var(--svg-ramp-stroke)" strokeWidth="3" />
      <line x1={impactX} y1={52} x2={impactX} y2={166} stroke="var(--svg-grid)" strokeDasharray="4 3" strokeWidth="1.4" />

      {/* Cart 1 */}
      <rect x={x1 - 24} y={114} width={48} height={34} rx={6} fill="#2563eb" stroke="var(--svg-block-stroke)" strokeWidth="2" />
      <text x={x1} y={135} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">{m1} kg</text>
      <circle cx={x1 - 12} cy={150} r={4.5} fill="var(--svg-ink)" />
      <circle cx={x1 + 12} cy={150} r={4.5} fill="var(--svg-ink)" />
      {Math.abs(curV1) > 0.15 && (
        <>
          <line x1={x1} y1={96} x2={x1 + Math.max(-55, Math.min(55, curV1 * 6.5))} y2={96} stroke="var(--svg-blue)" strokeWidth="2.4" markerEnd="url(#vec-blue)" />
          <text x={x1} y={84} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-blue)">{fmt(curV1)} m/s</text>
        </>
      )}

      {/* Cart 2 */}
      <rect x={x2 - 24} y={114} width={48} height={34} rx={6} fill="#059669" stroke="var(--svg-block-stroke)" strokeWidth="2" />
      <text x={x2} y={135} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ffffff">{m2} kg</text>
      <circle cx={x2 - 12} cy={150} r={4.5} fill="var(--svg-ink)" />
      <circle cx={x2 + 12} cy={150} r={4.5} fill="var(--svg-ink)" />
      {Math.abs(curV2) > 0.15 && (
        <>
          <line x1={x2} y1={96} x2={x2 + Math.max(-55, Math.min(55, curV2 * 6.5))} y2={96} stroke="var(--svg-green)" strokeWidth="2.4" markerEnd="url(#vec-emerald)" />
          <text x={x2} y={84} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--svg-green)">{fmt(curV2)} m/s</text>
        </>
      )}

      {Math.abs(tNow - tImpact) < 0.18 && (
        <text x={impactX} y={64} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--svg-red)">⚡ IMPULSE J</text>
      )}
    </svg>
  );
}

function WorkEnergyPowerSvg({
  slopeDeg,
  speed,
  drivingF,
  resistF,
  weightSlope,
  tNow,
}: {
  slopeDeg: number;
  speed: number;
  drivingF: number;
  resistF: number;
  weightSlope: number;
  tNow: number;
}) {
  const theta = (slopeDeg * Math.PI) / 180;
  const x0 = 36;
  const y0 = 195;
  const len = 286;
  const x1 = x0 + len * Math.cos(theta);
  const y1 = y0 - len * Math.sin(theta);

  const frac = 0.22 + ((tNow * speed * 0.03) % 0.56);
  const cx = x0 + frac * len * Math.cos(theta) - 16 * Math.sin(theta);
  const cy = y0 - frac * len * Math.sin(theta) - 16 * Math.cos(theta);
  const tx = Math.cos(theta);
  const ty = -Math.sin(theta);

  const fScale = 58 / Math.max(drivingF, resistF + weightSlope, 1000);
  const dLen = Math.min(72, Math.max(18, drivingF * fScale));
  const rLen = Math.min(72, Math.max(14, (resistF + weightSlope) * fScale));

  return (
    <svg
      viewBox="0 0 360 220"
      className="h-56 w-full rounded-xl border border-slate-200"
      style={{ background: "var(--svg-bg)" }}
    >
      <ArrowMarkerDefs />
      <line x1={x0} y1={y0} x2={334} y2={y0} stroke="var(--svg-ramp-stroke)" strokeWidth="2" />
      <polygon points={`${x0},${y0} ${x1},${y1} ${x1},${y0}`} fill="var(--svg-ramp)" stroke="var(--svg-ramp-stroke)" strokeWidth="2" />
      <text x={x0 + 42} y={y0 - 6} fontSize="10.5" fontWeight="700" fill="var(--svg-ink)">θ = {slopeDeg}°</text>

      <line x1={cx + 26 * tx} y1={cy + 26 * ty} x2={cx + (26 + dLen) * tx} y2={cy + (26 + dLen) * ty} stroke="var(--svg-blue)" strokeWidth="2.5" markerEnd="url(#vec-blue)" />
      <text x={cx + (32 + dLen) * tx} y={cy + (32 + dLen) * ty - 5} fontSize="10.5" fontWeight="700" fill="var(--svg-blue)">F = P/v</text>

      <line x1={cx - 26 * tx} y1={cy - 26 * ty} x2={cx - (26 + rLen) * tx} y2={cy - (26 + rLen) * ty} stroke="var(--svg-red)" strokeWidth="2.5" markerEnd="url(#vec-rose)" />
      <text x={Math.max(14, cx - (48 + rLen) * tx)} y={cy - (22 + rLen) * ty + 16} fontSize="10" fontWeight="700" fill="var(--svg-red)">R_f + mg sin θ</text>

      <g transform={`translate(${cx}, ${cy}) rotate(${-slopeDeg})`}>
        <rect x={-26} y={-14} width={52} height={22} rx={6} fill="#334155" stroke="var(--svg-block-stroke)" strokeWidth="1.5" />
        <rect x={-14} y={-22} width={28} height={11} rx={4} fill="#38bdf8" />
        <circle cx={-14} cy={10} r={5.5} fill="var(--svg-ink)" />
        <circle cx={14} cy={10} r={5.5} fill="var(--svg-ink)" />
      </g>
    </svg>
  );
}
