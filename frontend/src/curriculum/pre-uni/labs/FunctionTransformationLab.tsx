import { useMemo, useState } from "react";
import { Mafs, Coordinates, Plot, Point, Line } from "mafs";
import { RotateCcw, CheckCircle2, Target } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";

type BaseFunctionKey = "quadratic" | "sine" | "abs" | "cubic";

interface BaseFunctionDef {
  key: BaseFunctionKey;
  label: string;
  formulaLatex: string;
  fn: (x: number) => number;
  renderTransformedLatex: (a: number, b: number, c: number, d: number) => string;
}

function formatShift(varName: string, shift: number): string {
  if (shift === 0) return varName;
  return shift > 0 ? `(${varName} - ${shift})` : `(${varName} + ${Math.abs(shift)})`;
}

function formatOuterScale(a: number): string {
  if (a === 1) return "";
  if (a === -1) return "-";
  return `${a}`;
}

function formatInnerScale(b: number, innerArg: string): string {
  if (b === 1) return innerArg;
  if (b === -1) return `-${innerArg}`;
  return `${b}${innerArg}`;
}

function formatVerticalShift(d: number): string {
  if (d === 0) return "";
  return d > 0 ? ` + ${d}` : ` - ${Math.abs(d)}`;
}

const BASE_FUNCTIONS: Record<BaseFunctionKey, BaseFunctionDef> = {
  quadratic: {
    key: "quadratic",
    label: "Quadratic  f(x) = x²",
    formulaLatex: "f(x) = x^2",
    fn: (x) => x * x,
    renderTransformedLatex: (a, b, c, d) => {
      const inner = formatInnerScale(b, formatShift("x", c));
      const wrapped = b === 1 && c === 0 ? "x^2" : `\\left(${inner}\\right)^2`;
      return `g(x) = ${formatOuterScale(a)}${wrapped}${formatVerticalShift(d)}`;
    },
  },
  sine: {
    key: "sine",
    label: "Sine  f(x) = sin(x)",
    formulaLatex: "f(x) = \\sin(x)",
    fn: (x) => Math.sin(x),
    renderTransformedLatex: (a, b, c, d) => {
      const inner = formatInnerScale(b, formatShift("x", c));
      return `g(x) = ${formatOuterScale(a)}\\sin\\!\\left(${inner}\\right)${formatVerticalShift(d)}`;
    },
  },
  abs: {
    key: "abs",
    label: "Modulus  f(x) = |x|",
    formulaLatex: "f(x) = |x|",
    fn: (x) => Math.abs(x),
    renderTransformedLatex: (a, b, c, d) => {
      const inner = formatInnerScale(b, formatShift("x", c));
      return `g(x) = ${formatOuterScale(a)}\\left|${inner}\\right|${formatVerticalShift(d)}`;
    },
  },
  cubic: {
    key: "cubic",
    label: "Cubic  f(x) = x³",
    formulaLatex: "f(x) = x^3",
    fn: (x) => x * x * x,
    renderTransformedLatex: (a, b, c, d) => {
      const inner = formatInnerScale(b, formatShift("x", c));
      const wrapped = b === 1 && c === 0 ? "x^3" : `\\left(${inner}\\right)^3`;
      return `g(x) = ${formatOuterScale(a)}${wrapped}${formatVerticalShift(d)}`;
    },
  },
};

interface TransformChallenge {
  title: string;
  baseKey: BaseFunctionKey;
  targetLatex: string;
  a: number;
  b: number;
  c: number;
  d: number;
  hint: string;
}

const CHALLENGES: TransformChallenge[] = [
  {
    title: "Challenge 1: Vertex Shift & Reflection",
    baseKey: "quadratic",
    targetLatex: "g(x) = -(x - 2)^2 + 3",
    a: -1,
    b: 1,
    c: 2,
    d: 3,
    hint: "Reflect vertically (a = -1), shift right by 2 (c = 2), and shift up by 3 (d = 3).",
  },
  {
    title: "Challenge 2: Frequency Doubling & Amplitude",
    baseKey: "sine",
    targetLatex: "g(x) = 2\\sin(2x) - 1",
    a: 2,
    b: 2,
    c: 0,
    d: -1,
    hint: "Set amplitude a = 2, horizontal compression factor b = 2, and midline d = -1.",
  },
  {
    title: "Challenge 3: Shifted V-Graph",
    baseKey: "abs",
    targetLatex: "g(x) = 1.5|x + 2| - 2",
    a: 1.5,
    b: 1,
    c: -2,
    d: -2,
    hint: "Remember |x + 2| corresponds to c = -2 (a shift 2 units left).",
  },
];

export function FunctionTransformationLab() {
  const [baseKey, setBaseKey] = useState<BaseFunctionKey>("quadratic");
  const [a, setA] = useState<number>(1);
  const [b, setB] = useState<number>(1);
  const [c, setC] = useState<number>(0);
  const [d, setD] = useState<number>(0);
  const [probeX, setProbeX] = useState<number>(1);

  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showChallengeHint, setShowChallengeHint] = useState<boolean>(false);

  const currentBase = BASE_FUNCTIONS[baseKey];
  const activeChallenge = CHALLENGES[challengeIdx];

  const transformedLatex = useMemo(
    () => currentBase.renderTransformedLatex(a, b, c, d),
    [currentBase, a, b, c, d]
  );

  const resetParameters = () => {
    setA(1);
    setB(1);
    setC(0);
    setD(0);
  };

  const selectChallenge = (idx: number) => {
    setChallengeIdx(idx);
    setBaseKey(CHALLENGES[idx].baseKey);
    setShowChallengeHint(false);
    resetParameters();
  };

  const isChallengeSolved =
    baseKey === activeChallenge.baseKey &&
    Math.abs(a - activeChallenge.a) < 0.01 &&
    Math.abs(b - activeChallenge.b) < 0.01 &&
    Math.abs(c - activeChallenge.c) < 0.01 &&
    Math.abs(d - activeChallenge.d) < 0.01;

  // Point-mapping geometry: (x0, f(x0)) -> (x0 / b + c, a * f(x0) + d)
  const baseY = currentBase.fn(probeX);
  const mappedX = probeX / b + c;
  const mappedY = a * baseY + d;

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">Module 2 • Interactive 2D Lab</span>
          <button type="button" className="hint-toggle-btn" onClick={resetParameters}>
            <RotateCcw size={14} />
            Reset Sliders
          </button>
        </div>

        <h2 className="problem-title">Function Transformation Sandbox</h2>
        <p className="problem-prompt">
          Explore how outer parameters (<MathDisplay latex="a, d" />) transform outputs vertically while
          inner parameters (<MathDisplay latex="b, c" />) transform inputs horizontally in{" "}
          <MathDisplay latex="g(x) = a\,f\big(b(x - c)\big) + d" />.
        </p>

        <div className="function-selector-row">
          {(Object.keys(BASE_FUNCTIONS) as BaseFunctionKey[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`tab-btn ${baseKey === key ? "active" : ""}`}
              onClick={() => setBaseKey(key)}
            >
              {BASE_FUNCTIONS[key].label}
            </button>
          ))}
        </div>

        <div className="equation-readout-bar">
          <div>
            <span className="readout-label">Reference Curve (Dashed):</span>
            <MathDisplay latex={currentBase.formulaLatex} />
          </div>
          <div>
            <span className="readout-label">Transformed Curve (Solid):</span>
            <MathDisplay latex={transformedLatex} />
          </div>
        </div>

        <div className="lab-grid">
          <div className="mafs-frame">
            <Mafs viewBox={{ x: [-6, 6], y: [-5, 5] }} preserveAspectRatio={false} height={400}>
              <Coordinates.Cartesian subdivisions={2} />

              {/* Base Reference Function */}
              <Plot.OfX
                y={(x) => currentBase.fn(x)}
                color="#94a3b8"
                style="dashed"
                weight={2}
              />

              {/* Transformed Function g(x) = a * f(b * (x - c)) + d */}
              <Plot.OfX
                y={(x) => a * currentBase.fn(b * (x - c)) + d}
                color="#2563eb"
                weight={3}
              />

              {/* Geometric Point Mapping Vector */}
              <Line.Segment
                point1={[probeX, baseY]}
                point2={[mappedX, mappedY]}
                style="dashed"
                color="#f59e0b"
              />
              <Point x={probeX} y={baseY} color="#64748b" />
              <Point x={mappedX} y={mappedY} color="#2563eb" />
            </Mafs>

            <div className="point-mapping-caption">
              Tracked Point Mapping:{" "}
              <MathDisplay
                latex={`(${probeX.toFixed(1)},\\, ${baseY.toFixed(2)}) \\;\\mapsto\\; (${mappedX.toFixed(2)},\\, ${mappedY.toFixed(2)})`}
              />
            </div>
          </div>

          <div className="controls-panel">
            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="slider-a">
                  Vertical Stretch / Reflection (<strong>a</strong>)
                </label>
                <span className="slider-val">{a.toFixed(1)}</span>
              </div>
              <input
                id="slider-a"
                type="range"
                min={-3}
                max={3}
                step={0.5}
                value={a}
                onChange={(e) => setA(parseFloat(e.target.value))}
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="slider-b">
                  Horizontal Compression (<strong>b</strong>)
                </label>
                <span className="slider-val">{b.toFixed(1)}</span>
              </div>
              <input
                id="slider-b"
                type="range"
                min={-2}
                max={3}
                step={0.5}
                value={b === 0 ? 0.5 : b}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setB(val === 0 ? 0.5 : val);
                }}
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="slider-c">
                  Horizontal Shift (<strong>c</strong>)
                </label>
                <span className="slider-val">{c.toFixed(1)}</span>
              </div>
              <input
                id="slider-c"
                type="range"
                min={-4}
                max={4}
                step={0.5}
                value={c}
                onChange={(e) => setC(parseFloat(e.target.value))}
              />
            </div>

            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="slider-d">
                  Vertical Shift (<strong>d</strong>)
                </label>
                <span className="slider-val">{d.toFixed(1)}</span>
              </div>
              <input
                id="slider-d"
                type="range"
                min={-4}
                max={4}
                step={0.5}
                value={d}
                onChange={(e) => setD(parseFloat(e.target.value))}
              />
            </div>

            <hr className="panel-divider" />

            <div className="slider-group">
              <div className="slider-header">
                <label htmlFor="slider-probe">
                  Tracked Anchor Input (<strong>x₀</strong>)
                </label>
                <span className="slider-val">{probeX.toFixed(1)}</span>
              </div>
              <input
                id="slider-probe"
                type="range"
                min={-3}
                max={3}
                step={0.5}
                value={probeX}
                onChange={(e) => setProbeX(parseFloat(e.target.value))}
              />
            </div>
          </div>
        </div>

        {/* Interactive Target-Matching Challenge */}
        <div className="challenge-box">
          <div className="challenge-header">
            <div className="challenge-title-row">
              <Target size={18} />
              <strong>{activeChallenge.title}</strong>
            </div>
            <div className="challenge-switcher">
              {CHALLENGES.map((ch, idx) => (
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
            Adjust the sliders above so the solid curve matches:{" "}
            <MathDisplay latex={activeChallenge.targetLatex} />
          </p>

          {isChallengeSolved ? (
            <div className="feedback-banner feedback-correct" style={{ marginTop: "0.75rem" }}>
              <CheckCircle2 size={20} />
              <div>
                <strong>Target Matched!</strong>
                <p>You accurately configured all transformation parameters.</p>
              </div>
            </div>
          ) : (
            <div className="challenge-footer">
              <button
                type="button"
                className="hint-toggle-btn"
                onClick={() => setShowChallengeHint((prev) => !prev)}
              >
                {showChallengeHint ? "Hide Hint" : "Need a Hint?"}
              </button>
              {showChallengeHint && <span className="challenge-hint-text">{activeChallenge.hint}</span>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
