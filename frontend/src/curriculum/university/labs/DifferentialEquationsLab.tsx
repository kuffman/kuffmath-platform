import { useEffect, useMemo, useState } from "react";
import { Mafs, Coordinates, Line, Point, Vector } from "mafs";
import { RotateCcw, CheckCircle2, Target } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { analyzeOdeAndField } from "@/services/casApi";
import type { OdeAnalyzeResponse, OdePresetId, VectorFieldId } from "@/types/math";

type LabSubMode = "ode_slope" | "vector_field";

interface OdePresetConfig {
  id: OdePresetId;
  label: string;
  latex: string;
  slopeFn: (x: number, y: number) => number | null;
}

const ODE_PRESETS: Record<OdePresetId, OdePresetConfig> = {
  logistic: {
    id: "logistic",
    label: "Logistic Growth",
    latex: "\\frac{dy}{dx} = y\\left(1 - \\frac{y}{3}\\right)",
    slopeFn: (_, y) => y * (1 - y / 3),
  },
  exponential: {
    id: "exponential",
    label: "Exponential Growth",
    latex: "\\frac{dy}{dx} = 0.5y",
    slopeFn: (_, y) => 0.5 * y,
  },
  circle: {
    id: "circle",
    label: "Orthogonal Circles",
    latex: "\\frac{dy}{dx} = -\\frac{x}{y}",
    slopeFn: (x, y) => (Math.abs(y) < 0.04 ? null : -x / y),
  },
  isocline: {
    id: "isocline",
    label: "Linear Isocline",
    latex: "\\frac{dy}{dx} = x - y",
    slopeFn: (x, y) => x - y,
  },
};

interface VectorFieldConfig {
  id: VectorFieldId;
  label: string;
  latex: string;
  evalField: (x: number, y: number) => [number, number];
}

const VECTOR_FIELDS: Record<VectorFieldId, VectorFieldConfig> = {
  vortex: {
    id: "vortex",
    label: "Rotational Vortex",
    latex: "\\mathbf{F}(x, y) = \\langle -y,\\; x \\rangle",
    evalField: (x, y) => [-y, x],
  },
  source: {
    id: "source",
    label: "Radial Source",
    latex: "\\mathbf{F}(x, y) = \\langle x,\\; y \\rangle",
    evalField: (x, y) => [x, y],
  },
  saddle_field: {
    id: "saddle_field",
    label: "Hyperbolic Saddle Flow",
    latex: "\\mathbf{F}(x, y) = \\langle x,\\; -y \\rangle",
    evalField: (x, y) => [x, -y],
  },
  spiral: {
    id: "spiral",
    label: "Expanding Spiral",
    latex: "\\mathbf{F}(x, y) = \\langle x - y,\\; x + y \\rangle",
    evalField: (x, y) => [x - y, x + y],
  },
};

function integrateRk4(
  f: (x: number, y: number) => number | null,
  x0: number,
  y0: number,
  h: number,
  steps: number
): Array<[number, number]> {
  const pts: Array<[number, number]> = [[x0, y0]];
  let x = x0;
  let y = y0;

  for (let i = 0; i < steps; i++) {
    const k1 = f(x, y);
    if (k1 === null || Math.abs(k1) > 18) break;
    const k2 = f(x + 0.5 * h, y + 0.5 * h * k1);
    if (k2 === null || Math.abs(k2) > 18) break;
    const k3 = f(x + 0.5 * h, y + 0.5 * h * k2);
    if (k3 === null || Math.abs(k3) > 18) break;
    const k4 = f(x + h, y + h * k3);
    if (k4 === null || Math.abs(k4) > 18) break;

    const nextX = x + h;
    const nextY = y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    if (!Number.isFinite(nextY) || Math.abs(nextY) > 5.5 || Math.abs(nextX) > 4.2) break;

    pts.push([nextX, nextY]);
    x = nextX;
    y = nextY;
  }
  return pts;
}

interface OdeChallenge {
  title: string;
  mode: LabSubMode;
  odeId?: OdePresetId;
  fieldId?: VectorFieldId;
  goalLatex: string;
  checkSolved: (x0: number, y0: number) => boolean;
  hint: string;
}

const ODE_CHALLENGES: OdeChallenge[] = [
  {
    title: "Challenge 1: Carrying Capacity Equilibrium (Logistic ODE)",
    mode: "ode_slope",
    odeId: "logistic",
    goalLatex: "y_0 = 3 \\quad \\Longrightarrow \\quad \\frac{dy}{dx} = 0 \\text{ (Horizontal equilibrium trajectory)}",
    checkSolved: (_, y0) => Math.abs(y0 - 3.0) < 0.05,
    hint: "Set y₀ = 3.00 on the Logistic Growth ODE to place the initial point on the upper equilibrium line.",
  },
  {
    title: "Challenge 2: Radius-2 Integral Circle (Orthogonal ODE)",
    mode: "ode_slope",
    odeId: "circle",
    goalLatex: "x_0^2 + y_0^2 = 4 \\quad \\text{(e.g. } x_0 = 0,\\; y_0 = 2\\text{)}",
    checkSolved: (x0, y0) => Math.abs(x0 * x0 + y0 * y0 - 4) < 0.15,
    hint: "Set x₀ = 0.00 and y₀ = 2.00 on Orthogonal Circles to trace the circle of radius 2.",
  },
  {
    title: "Challenge 3: Locate the Vector Field Stagnation Point",
    mode: "vector_field",
    fieldId: "vortex",
    goalLatex: "\\mathbf{F}(x_0, y_0) = \\langle 0, 0 \\rangle",
    checkSolved: (x0, y0) => Math.abs(x0) < 0.05 && Math.abs(y0) < 0.05,
    hint: "Switch to 2D Vector Fields and slide both x₀ and y₀ to 0.00 at the vortex center.",
  },
];

export function DifferentialEquationsLab() {
  const [subMode, setSubMode] = useState<LabSubMode>("ode_slope");
  const [odeId, setOdeId] = useState<OdePresetId>("logistic");
  const [fieldId, setFieldId] = useState<VectorFieldId>("vortex");
  const [x0, setX0] = useState<number>(0.0);
  const [y0, setY0] = useState<number>(0.5);

  const [analysis, setAnalysis] = useState<OdeAnalyzeResponse | null>(null);
  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    analyzeOdeAndField(odeId, x0, y0, fieldId)
      .then((res) => {
        if (!cancelled) setAnalysis(res);
      })
      .catch(() => {
        if (!cancelled) setAnalysis(null);
      });
    return () => {
      cancelled = true;
    };
  }, [odeId, x0, y0, fieldId]);

  const activeOde = ODE_PRESETS[odeId];
  const activeField = VECTOR_FIELDS[fieldId];

  // Precompute slope field line elements
  const slopeSegments = useMemo(() => {
    const segs: Array<{ p1: [number, number]; p2: [number, number] }> = [];
    const halfLen = 0.16;
    for (let gx = -3.5; gx <= 3.5; gx += 0.5) {
      for (let gy = -3.0; gy <= 3.0; gy += 0.5) {
        const m = activeOde.slopeFn(gx, gy);
        if (m === null) {
          segs.push({ p1: [gx, gy - halfLen], p2: [gx, gy + halfLen] });
        } else {
          const angle = Math.atan(m);
          const dx = halfLen * Math.cos(angle);
          const dy = halfLen * Math.sin(angle);
          segs.push({ p1: [gx - dx, gy - dy], p2: [gx + dx, gy + dy] });
        }
      }
    }
    return segs;
  }, [activeOde]);

  // RK4 forward and backward trajectory curves
  const trajectorySegments = useMemo(() => {
    const fwd = integrateRk4(activeOde.slopeFn, x0, y0, 0.06, 90);
    const bwd = integrateRk4(activeOde.slopeFn, x0, y0, -0.06, 90);
    const lines: Array<{ p1: [number, number]; p2: [number, number] }> = [];
    for (let i = 0; i < fwd.length - 1; i++) {
      lines.push({ p1: fwd[i], p2: fwd[i + 1] });
    }
    for (let i = 0; i < bwd.length - 1; i++) {
      lines.push({ p1: bwd[i], p2: bwd[i + 1] });
    }
    return lines;
  }, [activeOde, x0, y0]);

  // 2D Vector Field grid arrows
  const vectorArrows = useMemo(() => {
    const items: Array<{ tail: [number, number]; tip: [number, number] }> = [];
    for (let gx = -3.5; gx <= 3.5; gx += 0.7) {
      for (let gy = -2.8; gy <= 2.8; gy += 0.7) {
        const [vx, vy] = activeField.evalField(gx, gy);
        const mag = Math.hypot(vx, vy);
        if (mag < 1e-4) continue;
        const scaled = Math.min(0.42, 0.22 * Math.sqrt(mag));
        items.push({
          tail: [gx, gy],
          tip: [gx + (vx / mag) * scaled, gy + (vy / mag) * scaled],
        });
      }
    }
    return items;
  }, [activeField]);

  const [probeVx, probeVy] = activeField.evalField(x0, y0);
  const probeMag = Math.hypot(probeVx, probeVy);
  const probeTip: [number, number] =
    probeMag > 1e-4
      ? [
          x0 + (probeVx / probeMag) * Math.min(1.1, 0.45 * probeMag),
          y0 + (probeVy / probeMag) * Math.min(1.1, 0.45 * probeMag),
        ]
      : [x0, y0];

  const activeChallenge = ODE_CHALLENGES[challengeIdx];
  const isChallengeSolved =
    subMode === activeChallenge.mode &&
    (activeChallenge.odeId ? odeId === activeChallenge.odeId : true) &&
    (activeChallenge.fieldId ? fieldId === activeChallenge.fieldId : true) &&
    activeChallenge.checkSolved(x0, y0);

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">University Differential Equations &amp; Vector Fields</span>
          <button
            type="button"
            className="hint-toggle-btn"
            onClick={() => {
              setX0(0.0);
              setY0(0.5);
            }}
          >
            <RotateCcw size={14} />
            Reset (x₀, y₀)
          </button>
        </div>

        <h2 className="problem-title">
          {subMode === "ode_slope"
            ? "First-Order ODE Slope Fields & RK4 Trajectories"
            : "2D Vector Fields, Divergence & Curl"}
        </h2>

        {/* Sub-Mode Switcher */}
        <div className="function-selector-row">
          <button
            type="button"
            className={`tab-btn ${subMode === "ode_slope" ? "active" : ""}`}
            onClick={() => setSubMode("ode_slope")}
          >
            Mode 1: Slope Fields &amp; dsolve
          </button>
          <button
            type="button"
            className={`tab-btn ${subMode === "vector_field" ? "active" : ""}`}
            onClick={() => setSubMode("vector_field")}
          >
            Mode 2: 2D Vector Fields (div &amp; curl)
          </button>
        </div>

        {/* Preset Selector */}
        {subMode === "ode_slope" ? (
          <div className="function-selector-row">
            {(Object.keys(ODE_PRESETS) as OdePresetId[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`mini-pill ${odeId === key ? "active" : ""}`}
                onClick={() => setOdeId(key)}
              >
                {ODE_PRESETS[key].label}
              </button>
            ))}
          </div>
        ) : (
          <div className="function-selector-row">
            {(Object.keys(VECTOR_FIELDS) as VectorFieldId[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`mini-pill ${fieldId === key ? "active" : ""}`}
                onClick={() => setFieldId(key)}
              >
                {VECTOR_FIELDS[key].label}
              </button>
            ))}
          </div>
        )}

        {/* Initial Condition / Probe Sliders */}
        <div className="trig-controls-bar">
          <div className="angle-slider-box">
            <div className="slider-header">
              <label htmlFor="ode-x0">
                Initial / Probe <strong>x₀</strong>
              </label>
              <span className="slider-val">{x0.toFixed(2)}</span>
            </div>
            <input
              id="ode-x0"
              type="range"
              min={-3}
              max={3}
              step={0.25}
              value={x0}
              onChange={(e) => setX0(parseFloat(e.target.value))}
            />
          </div>

          <div className="angle-slider-box">
            <div className="slider-header">
              <label htmlFor="ode-y0">
                Initial / Probe <strong>y₀</strong>
              </label>
              <span className="slider-val">{y0.toFixed(2)}</span>
            </div>
            <input
              id="ode-y0"
              type="range"
              min={-2.5}
              max={3}
              step={0.25}
              value={y0}
              onChange={(e) => setY0(parseFloat(e.target.value))}
            />
          </div>
        </div>

        {/* Mafs Interactive Canvas */}
        <div className="mafs-frame" style={{ marginBottom: "1rem" }}>
          <div className="canvas-banner">
            {subMode === "ode_slope" ? (
              <>
                Differential Equation: <MathDisplay latex={activeOde.latex} /> • Seed{" "}
                <strong>
                  ({x0.toFixed(2)}, {y0.toFixed(2)})
                </strong>
              </>
            ) : (
              <>
                Vector Field: <MathDisplay latex={activeField.latex} /> • Probe{" "}
                <strong>
                  ({x0.toFixed(2)}, {y0.toFixed(2)})
                </strong>
              </>
            )}
          </div>

          <Mafs viewBox={{ x: [-4, 4], y: [-3.2, 3.5] }} preserveAspectRatio={false} height={380}>
            <Coordinates.Cartesian subdivisions={2} />

            {subMode === "ode_slope" ? (
              <>
                {slopeSegments.map((seg, idx) => (
                  <Line.Segment
                    key={idx}
                    point1={seg.p1}
                    point2={seg.p2}
                    color="#94a3b8"
                    weight={1.5}
                  />
                ))}

                {trajectorySegments.map((seg, idx) => (
                  <Line.Segment
                    key={`rk-${idx}`}
                    point1={seg.p1}
                    point2={seg.p2}
                    color="#2563eb"
                    weight={3}
                  />
                ))}

                <Point x={x0} y={y0} color="#dc2626" />
              </>
            ) : (
              <>
                {vectorArrows.map((arr, idx) => (
                  <Vector
                    key={idx}
                    tail={arr.tail}
                    tip={arr.tip}
                    color="#0284c7"
                    weight={1.75}
                  />
                ))}

                {probeMag > 1e-4 && (
                  <Vector tail={[x0, y0]} tip={probeTip} color="#d97706" weight={3} />
                )}
                <Point x={x0} y={y0} color="#dc2626" />
              </>
            )}
          </Mafs>
        </div>

        {/* Live SymPy Symbolic Diagnostics */}
        {analysis && (
          <div className="sympy-matrix-report">
            {subMode === "ode_slope" ? (
              <div className="trig-readout-grid">
                <div className="trig-stat-card sin-accent">
                  <span className="readout-label">SymPy General Solution (dsolve)</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.95rem" }}>
                    <MathDisplay latex={analysis.general_solution_latex} />
                  </div>
                </div>

                <div className="trig-stat-card cos-accent">
                  <span className="readout-label">
                    Particular Solution y({x0.toFixed(2)}) = {y0.toFixed(2)}
                  </span>
                  <div className="trig-stat-val" style={{ fontSize: "0.95rem" }}>
                    <MathDisplay latex={analysis.particular_solution_latex} />
                  </div>
                </div>

                <div className="trig-stat-card tan-accent">
                  <span className="readout-label">Local Tangent Slope dy/dx</span>
                  <div className="trig-stat-val">
                    {analysis.slope_at_ic === null ? "∞ (Vertical)" : analysis.slope_at_ic.toFixed(4)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="trig-readout-grid">
                <div className="trig-stat-card sin-accent">
                  <span className="readout-label">Scalar Divergence (∇ · F)</span>
                  <div className="trig-stat-val">
                    <MathDisplay latex={analysis.divergence_latex} /> (={analysis.divergence_at_pt.toFixed(2)})
                  </div>
                </div>

                <div className="trig-stat-card cos-accent">
                  <span className="readout-label">2D Scalar Curl (∂Q/∂x - ∂P/∂y)</span>
                  <div className="trig-stat-val">
                    <MathDisplay latex={analysis.curl_latex} /> (={analysis.curl_at_pt.toFixed(2)})
                  </div>
                </div>

                <div className="trig-stat-card tan-accent">
                  <span className="readout-label">Field Classification</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.88rem" }}>
                    {analysis.field_classification}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Interactive Challenge */}
        <div className="challenge-box">
          <div className="challenge-header">
            <div className="challenge-title-row">
              <Target size={18} />
              <strong>{activeChallenge.title}</strong>
            </div>
            <div className="challenge-switcher">
              {ODE_CHALLENGES.map((ch, idx) => (
                <button
                  key={ch.title}
                  type="button"
                  className={`mini-pill ${idx === challengeIdx ? "active" : ""}`}
                  onClick={() => {
                    setChallengeIdx(idx);
                    setSubMode(ODE_CHALLENGES[idx].mode);
                    if (ODE_CHALLENGES[idx].odeId) setOdeId(ODE_CHALLENGES[idx].odeId);
                    if (ODE_CHALLENGES[idx].fieldId) setFieldId(ODE_CHALLENGES[idx].fieldId);
                    setShowHint(false);
                    setX0(1.0);
                    setY0(1.0);
                  }}
                >
                  #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <p className="challenge-goal">
            Target Condition: <MathDisplay latex={activeChallenge.goalLatex} />
          </p>

          {isChallengeSolved ? (
            <div className="feedback-banner feedback-correct" style={{ marginTop: "0.75rem" }}>
              <CheckCircle2 size={20} />
              <div>
                <strong>Dynamical System State Verified!</strong>
                <p>You positioned the initial condition on the target invariant state.</p>
              </div>
            </div>
          ) : (
            <div className="challenge-footer">
              <button
                type="button"
                className="hint-toggle-btn"
                onClick={() => setShowHint((prev) => !prev)}
              >
                {showHint ? "Hide Hint" : "Need a Hint?"}
              </button>
              {showHint && <span className="challenge-hint-text">{activeChallenge.hint}</span>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
