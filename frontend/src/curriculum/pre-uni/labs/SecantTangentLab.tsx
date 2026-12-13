import { useState } from "react";
import { Mafs, Coordinates, Plot, Point, Line } from "mafs";
import { RotateCcw, CheckCircle2, Target } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";

type CurveKey = "quadratic" | "cubic" | "sine" | "exp";

interface CurveDefinition {
  key: CurveKey;
  label: string;
  fLatex: string;
  fPrimeLatex: string;
  f: (x: number) => number;
  fPrime: (x: number) => number;
}

const CURVES: Record<CurveKey, CurveDefinition> = {
  quadratic: {
    key: "quadratic",
    label: "f(x) = 0.5x² - 2x",
    fLatex: "f(x) = 0.5x^2 - 2x",
    fPrimeLatex: "f'(x) = x - 2",
    f: (x) => 0.5 * x * x - 2 * x,
    fPrime: (x) => x - 2,
  },
  cubic: {
    key: "cubic",
    label: "f(x) = ⅓x³ - x",
    fLatex: "f(x) = \\frac{1}{3}x^3 - x",
    fPrimeLatex: "f'(x) = x^2 - 1",
    f: (x) => (x * x * x) / 3 - x,
    fPrime: (x) => x * x - 1,
  },
  sine: {
    key: "sine",
    label: "f(x) = sin(x)",
    fLatex: "f(x) = \\sin(x)",
    fPrimeLatex: "f'(x) = \\cos(x)",
    f: (x) => Math.sin(x),
    fPrime: (x) => Math.cos(x),
  },
  exp: {
    key: "exp",
    label: "f(x) = e^(0.5x)",
    fLatex: "f(x) = e^{0.5x}",
    fPrimeLatex: "f'(x) = 0.5e^{0.5x}",
    f: (x) => Math.exp(0.5 * x),
    fPrime: (x) => 0.5 * Math.exp(0.5 * x),
  },
};

interface CalculusChallenge {
  title: string;
  curveKey: CurveKey;
  goalLatex: string;
  checkSolved: (x0: number, dx: number) => boolean;
  hint: string;
}

const CALCULUS_CHALLENGES: CalculusChallenge[] = [
  {
    title: "Challenge 1: Locate the Local Minimum (Stationary Point)",
    curveKey: "quadratic",
    goalLatex: "f'(x_0) = 0 \\quad \\text{on} \\quad f(x) = 0.5x^2 - 2x",
    checkSolved: (x0) => Math.abs(x0 - 2.0) < 0.01,
    hint: "Solve f'(x) = x - 2 = 0 by sliding base point x₀ to 2.0.",
  },
  {
    title: "Challenge 2: Converge Secant to Tangent at x₀ = 1",
    curveKey: "cubic",
    goalLatex: "\\text{Set } x_0 = 1 \\text{ and shrink } |\\Delta x| \\le 0.05 \\text{ so } m_{\\text{sec}} \\approx f'(1) = 0",
    checkSolved: (x0, dx) => Math.abs(x0 - 1.0) < 0.01 && Math.abs(dx) <= 0.05,
    hint: "Move x₀ to 1.0 (local minimum of ⅓x³ - x), then slide Δx into [-0.05, 0.05].",
  },
  {
    title: "Challenge 3: Unit Instantaneous Slope on Exponential",
    curveKey: "exp",
    goalLatex: "\\text{At } x_0 = 0, \\text{ shrink } |\\Delta x| \\le 0.05 \\text{ to measure } f'(0) = 0.5",
    checkSolved: (x0, dx) => Math.abs(x0 - 0.0) < 0.01 && Math.abs(dx) <= 0.05,
    hint: "Set x₀ = 0 and reduce |Δx| to 0.05 or 0 to watch the secant slope lock onto 0.500.",
  },
];

export function SecantTangentLab() {
  const [curveKey, setCurveKey] = useState<CurveKey>("quadratic");
  const [x0, setX0] = useState<number>(0.5);
  const [dx, setDx] = useState<number>(1.5);
  const [showTrueTangent, setShowTrueTangent] = useState<boolean>(true);
  const [showDerivativePlot, setShowDerivativePlot] = useState<boolean>(true);

  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  const curve = CURVES[curveKey];
  const y0 = curve.f(x0);
  const trueSlope = curve.fPrime(x0);

  const isLimitReached = Math.abs(dx) < 0.001;
  const x1 = x0 + dx;
  const y1 = curve.f(x1);
  const secantSlope = isLimitReached ? trueSlope : (y1 - y0) / dx;

  const activeChallenge = CALCULUS_CHALLENGES[challengeIdx];
  const isChallengeSolved =
    curveKey === activeChallenge.curveKey && activeChallenge.checkSolved(x0, dx);

  const selectChallenge = (idx: number) => {
    setChallengeIdx(idx);
    setCurveKey(CALCULUS_CHALLENGES[idx].curveKey);
    setShowHint(false);
    setX0(-1.0);
    setDx(1.5);
  };

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">Module 7 • Interactive 2D Lab</span>
          <button
            type="button"
            className="hint-toggle-btn"
            onClick={() => {
              setX0(0.5);
              setDx(1.5);
            }}
          >
            <RotateCcw size={14} />
            Reset x₀ &amp; Δx
          </button>
        </div>

        <h2 className="problem-title">Secant-to-Tangent Calculus Zoomer</h2>
        <p className="problem-prompt">
          Differentiation from first principles defines the instantaneous derivative as{" "}
          <MathDisplay latex="f'(x_0) = \lim_{\Delta x \to 0} \frac{f(x_0 + \Delta x) - f(x_0)}{\Delta x}" />.
          Shrink <MathDisplay latex="\Delta x \to 0" /> to watch the secant line merge with the tangent line.
        </p>

        <div className="function-selector-row">
          {(Object.keys(CURVES) as CurveKey[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`tab-btn ${curveKey === key ? "active" : ""}`}
              onClick={() => setCurveKey(key)}
            >
              {CURVES[key].label}
            </button>
          ))}
        </div>

        {/* Live Difference Quotient Readout */}
        <div className="trig-readout-grid">
          <div className="trig-stat-card">
            <span className="readout-label">Base Point (x₀, f(x₀))</span>
            <div className="trig-stat-val">
              ({x0.toFixed(2)}, {y0.toFixed(2)})
            </div>
          </div>

          <div className="trig-stat-card tan-accent">
            <span className="readout-label">Secant Slope (Δy / Δx)</span>
            <div className="trig-stat-val">
              {secantSlope.toFixed(4)}
            </div>
            <span className="quadrant-tag">
              {isLimitReached ? "Limit Δx → 0 reached" : `Step Δx = ${dx.toFixed(2)}`}
            </span>
          </div>

          <div className="trig-stat-card sin-accent">
            <span className="readout-label">Exact Derivative f'(x₀)</span>
            <div className="trig-stat-val">
              {trueSlope.toFixed(4)}
            </div>
            <span className="quadrant-tag">
              Error: {Math.abs(secantSlope - trueSlope).toFixed(4)}
            </span>
          </div>
        </div>

        {/* Sliders & Overlay Toggles */}
        <div className="trig-controls-bar">
          <div className="angle-slider-box">
            <div className="slider-header">
              <label htmlFor="x0-slider">
                Anchor Point <strong>x₀</strong>
              </label>
              <span className="slider-val">{x0.toFixed(2)}</span>
            </div>
            <input
              id="x0-slider"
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
              <label htmlFor="dx-slider">
                Step Size <strong>Δx</strong> (Slide toward 0)
              </label>
              <span className="slider-val">{dx.toFixed(2)}</span>
            </div>
            <input
              id="dx-slider"
              type="range"
              min={-2}
              max={2}
              step={0.05}
              value={dx}
              onChange={(e) => setDx(parseFloat(e.target.value))}
            />
          </div>

          <div className="wave-toggles">
            <label className="toggle-chip sin-chip">
              <input
                type="checkbox"
                checked={showTrueTangent}
                onChange={(e) => setShowTrueTangent(e.target.checked)}
              />
              Tangent Line
            </label>
            <label className="toggle-chip cos-chip">
              <input
                type="checkbox"
                checked={showDerivativePlot}
                onChange={(e) => setShowDerivativePlot(e.target.checked)}
              />
              Plot f'(x)
            </label>
          </div>
        </div>

        {/* Synchronized Function & Derivative Canvases */}
        <div className="dual-mafs-grid">
          <div className="mafs-frame">
            <div className="canvas-banner">
              Function Curve: <MathDisplay latex={curve.fLatex} />
            </div>
            <Mafs viewBox={{ x: [-4, 4], y: [-4, 5] }} preserveAspectRatio={false} height={340}>
              <Coordinates.Cartesian subdivisions={2} />

              {/* Function Curve */}
              <Plot.OfX y={(x) => curve.f(x)} color="#0f172a" weight={2.5} />

              {/* True Tangent Line */}
              {showTrueTangent && (
                <Plot.OfX
                  y={(x) => y0 + trueSlope * (x - x0)}
                  color="#2563eb"
                  style="dashed"
                  weight={2}
                />
              )}

              {/* Secant Line */}
              {!isLimitReached && (
                <Plot.OfX
                  y={(x) => y0 + secantSlope * (x - x0)}
                  color="#d97706"
                  weight={2.5}
                />
              )}

              {/* Rise / Run Right Triangle */}
              {!isLimitReached && (
                <>
                  <Line.Segment point1={[x0, y0]} point2={[x1, y0]} style="dashed" color="#64748b" />
                  <Line.Segment point1={[x1, y0]} point2={[x1, y1]} style="dashed" color="#64748b" />
                  <Point x={x1} y={y1} color="#d97706" />
                </>
              )}

              <Point x={x0} y={y0} color="#2563eb" />
            </Mafs>
          </div>

          <div className="mafs-frame">
            <div className="canvas-banner">
              Derivative Curve: <MathDisplay latex={curve.fPrimeLatex} />
            </div>
            <Mafs viewBox={{ x: [-4, 4], y: [-4, 5] }} preserveAspectRatio={false} height={340}>
              <Coordinates.Cartesian subdivisions={2} />

              {showDerivativePlot && (
                <Plot.OfX y={(x) => curve.fPrime(x)} color="#059669" weight={2.5} />
              )}

              {/* Exact Derivative Point (x0, f'(x0)) */}
              <Point x={x0} y={trueSlope} color="#059669" />

              {/* Secant Approximation Point (x0, Δy/Δx) */}
              {!isLimitReached && (
                <>
                  <Line.Segment
                    point1={[x0, trueSlope]}
                    point2={[x0, secantSlope]}
                    style="dashed"
                    color="#d97706"
                  />
                  <Point x={x0} y={secantSlope} color="#d97706" />
                </>
              )}
            </Mafs>
          </div>
        </div>

        {/* Interactive Calculus Challenge */}
        <div className="challenge-box">
          <div className="challenge-header">
            <div className="challenge-title-row">
              <Target size={18} />
              <strong>{activeChallenge.title}</strong>
            </div>
            <div className="challenge-switcher">
              {CALCULUS_CHALLENGES.map((ch, idx) => (
                <button
                  key={ch.title}
                  type="button"
                  className={`mini-pill ${idx === challengeIdx ? "active" : ""}`}
                  onClick={() => selectChallenge(idx)}
                >
                  #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <p className="challenge-goal">
            Goal: <MathDisplay latex={activeChallenge.goalLatex} />
          </p>

          {isChallengeSolved ? (
            <div className="feedback-banner feedback-correct" style={{ marginTop: "0.75rem" }}>
              <CheckCircle2 size={20} />
              <div>
                <strong>Calculus Goal Achieved!</strong>
                <p>You accurately located the derivative behavior using the secant-to-tangent limit.</p>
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
