import { useEffect, useMemo, useState } from "react";
import { Mafs, Coordinates, Plot, Point, Line, Circle } from "mafs";
import { RotateCcw, CheckCircle2, Target } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";

interface SpecialAngle {
  labelLatex: string;
  deg: number;
  rad: number;
  sinLatex: string;
  cosLatex: string;
  tanLatex: string;
}

const SPECIAL_ANGLES: SpecialAngle[] = [
  { labelLatex: "0", deg: 0, rad: 0, sinLatex: "0", cosLatex: "1", tanLatex: "0" },
  { labelLatex: "\\frac{\\pi}{6}", deg: 30, rad: Math.PI / 6, sinLatex: "\\frac{1}{2}", cosLatex: "\\frac{\\sqrt{3}}{2}", tanLatex: "\\frac{\\sqrt{3}}{3}" },
  { labelLatex: "\\frac{\\pi}{4}", deg: 45, rad: Math.PI / 4, sinLatex: "\\frac{\\sqrt{2}}{2}", cosLatex: "\\frac{\\sqrt{2}}{2}", tanLatex: "1" },
  { labelLatex: "\\frac{\\pi}{3}", deg: 60, rad: Math.PI / 3, sinLatex: "\\frac{\\sqrt{3}}{2}", cosLatex: "\\frac{1}{2}", tanLatex: "\\sqrt{3}" },
  { labelLatex: "\\frac{\\pi}{2}", deg: 90, rad: Math.PI / 2, sinLatex: "1", cosLatex: "0", tanLatex: "\\text{undefined}" },
  { labelLatex: "\\frac{2\\pi}{3}", deg: 120, rad: (2 * Math.PI) / 3, sinLatex: "\\frac{\\sqrt{3}}{2}", cosLatex: "-\\frac{1}{2}", tanLatex: "-\\sqrt{3}" },
  { labelLatex: "\\frac{3\\pi}{4}", deg: 135, rad: (3 * Math.PI) / 4, sinLatex: "\\frac{\\sqrt{2}}{2}", cosLatex: "-\\frac{\\sqrt{2}}{2}", tanLatex: "-1" },
  { labelLatex: "\\frac{5\\pi}{6}", deg: 150, rad: (5 * Math.PI) / 6, sinLatex: "\\frac{1}{2}", cosLatex: "-\\frac{\\sqrt{3}}{2}", tanLatex: "-\\frac{\\sqrt{3}}{3}" },
  { labelLatex: "\\pi", deg: 180, rad: Math.PI, sinLatex: "0", cosLatex: "-1", tanLatex: "0" },
  { labelLatex: "\\frac{7\\pi}{6}", deg: 210, rad: (7 * Math.PI) / 6, sinLatex: "-\\frac{1}{2}", cosLatex: "-\\frac{\\sqrt{3}}{2}", tanLatex: "\\frac{\\sqrt{3}}{3}" },
  { labelLatex: "\\frac{5\\pi}{4}", deg: 225, rad: (5 * Math.PI) / 4, sinLatex: "-\\frac{\\sqrt{2}}{2}", cosLatex: "-\\frac{\\sqrt{2}}{2}", tanLatex: "1" },
  { labelLatex: "\\frac{4\\pi}{3}", deg: 240, rad: (4 * Math.PI) / 3, sinLatex: "-\\frac{\\sqrt{3}}{2}", cosLatex: "-\\frac{1}{2}", tanLatex: "\\sqrt{3}" },
  { labelLatex: "\\frac{3\\pi}{2}", deg: 270, rad: (3 * Math.PI) / 2, sinLatex: "-1", cosLatex: "0", tanLatex: "\\text{undefined}" },
  { labelLatex: "\\frac{5\\pi}{3}", deg: 300, rad: (5 * Math.PI) / 3, sinLatex: "-\\frac{\\sqrt{3}}{2}", cosLatex: "\\frac{1}{2}", tanLatex: "-\\sqrt{3}" },
  { labelLatex: "\\frac{7\\pi}{4}", deg: 315, rad: (7 * Math.PI) / 4, sinLatex: "-\\frac{\\sqrt{2}}{2}", cosLatex: "\\frac{\\sqrt{2}}{2}", tanLatex: "-1" },
  { labelLatex: "\\frac{11\\pi}{6}", deg: 330, rad: (11 * Math.PI) / 6, sinLatex: "-\\frac{1}{2}", cosLatex: "\\frac{\\sqrt{3}}{2}", tanLatex: "-\\frac{\\sqrt{3}}{3}" },
  { labelLatex: "2\\pi", deg: 360, rad: 2 * Math.PI, sinLatex: "0", cosLatex: "1", tanLatex: "0" },
];

interface TrigChallenge {
  title: string;
  goalLatex: string;
  targetDeg: number;
  hint: string;
}

const TRIG_CHALLENGES: TrigChallenge[] = [
  {
    title: "Challenge 1: Second-Quadrant Sine",
    goalLatex: "\\sin(\\theta) = \\frac{\\sqrt{3}}{2} \\quad \\text{and} \\quad \\cos(\\theta) < 0",
    targetDeg: 120,
    hint: "Sine is positive in Quadrants I and II, while cosine is negative in Quadrant II (120° = 2π/3).",
  },
  {
    title: "Challenge 2: Equal Negative Sine & Cosine",
    goalLatex: "\\sin(\\theta) = -\\frac{\\sqrt{2}}{2} \\quad \\text{and} \\quad \\cos(\\theta) = -\\frac{\\sqrt{2}}{2}",
    targetDeg: 225,
    hint: "Both sine and cosine are negative in Quadrant III at a 45° reference angle (225° = 5π/4).",
  },
  {
    title: "Challenge 3: Negative Tangent Unit Ratio",
    goalLatex: "\\tan(\\theta) = -1 \\quad \\text{with} \\quad \\frac{3\\pi}{2} < \\theta < 2\\pi",
    targetDeg: 315,
    hint: "Look in Quadrant IV where sin(θ) = -cos(θ), which occurs at 315° = 7π/4.",
  },
];

function getQuadrantLabel(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized === 0 || normalized === 90 || normalized === 180 || normalized === 270) {
    return "Quadrantal Axis";
  }
  if (normalized < 90) return "Quadrant I (All +)";
  if (normalized < 180) return "Quadrant II (Sin +)";
  if (normalized < 270) return "Quadrant III (Tan +)";
  return "Quadrant IV (Cos +)";
}

export function UnitCircleLab() {
  const [angleDeg, setAngleDeg] = useState<number>(30);
  const [showSin, setShowSin] = useState<boolean>(true);
  const [showCos, setShowCos] = useState<boolean>(true);
  const [showTan, setShowTan] = useState<boolean>(false);

  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  const theta = (angleDeg * Math.PI) / 180;
  const cosVal = Math.cos(theta);
  const sinVal = Math.sin(theta);
  const isTanUndefined = Math.abs(cosVal) < 1e-4;
  const tanVal = isTanUndefined ? NaN : Math.tan(theta);

  const matchedSpecial = useMemo(
    () => SPECIAL_ANGLES.find((item) => item.deg === angleDeg) ?? null,
    [angleDeg]
  );

  const activeChallenge = TRIG_CHALLENGES[challengeIdx];
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setAngleDeg((prev) => (prev + 2) % 360);
    }, 45);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const isChallengeSolved = angleDeg === activeChallenge.targetDeg;

  const selectChallenge = (idx: number) => {
    setIsPlaying(false);
    setChallengeIdx(idx);
    setShowHint(false);
    setAngleDeg(0);
  };

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">Module 4 • Interactive 2D Lab</span>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <button
              type="button"
              className="hint-toggle-btn"
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? "⏸ Pause Sweep" : "▶ Play Sweep"}
            </button>
            <button
              type="button"
              className="hint-toggle-btn"
              onClick={() => {
                setIsPlaying(false);
                setAngleDeg(30);
              }}
            >
              <RotateCcw size={14} />
              Reset to π/6
            </button>
          </div>
        </div>

        <h2 className="problem-title">Unit Circle &amp; Trigonometric Wave Unwrapper</h2>
        <p className="problem-prompt">
          Rotate angle <MathDisplay latex="\theta" /> around the unit circle{" "}
          <MathDisplay latex="x^2 + y^2 = 1" /> to observe how the horizontal coordinate{" "}
          <MathDisplay latex="\cos(\theta)" /> and vertical height{" "}
          <MathDisplay latex="\sin(\theta)" /> unwrap into periodic waves.
        </p>

        {/* Special Angle Quick-Snap Bar */}
        <div className="special-angles-bar" role="group" aria-label="Special radian angles">
          {SPECIAL_ANGLES.map((item) => (
            <button
              key={item.deg}
              type="button"
              className={`angle-pill ${angleDeg === item.deg ? "active" : ""}`}
              onClick={() => {
                setIsPlaying(false);
                setAngleDeg(item.deg);
              }}
            >
              <MathDisplay latex={item.labelLatex} />
            </button>
          ))}
        </div>

        {/* Exact & Decimal Live Readout */}
        <div className="trig-readout-grid">
          <div className="trig-stat-card">
            <span className="readout-label">Angle θ</span>
            <div className="trig-stat-val">
              {matchedSpecial ? (
                <MathDisplay latex={`${matchedSpecial.labelLatex}\\; (${angleDeg}^\\circ)`} />
              ) : (
                <span>
                  {theta.toFixed(3)} rad ({angleDeg}°)
                </span>
              )}
            </div>
            <span className="quadrant-tag">{getQuadrantLabel(angleDeg)}</span>
          </div>

          <div className="trig-stat-card sin-accent">
            <span className="readout-label">sin(θ) — Vertical (y)</span>
            <div className="trig-stat-val">
              {matchedSpecial ? (
                <MathDisplay latex={matchedSpecial.sinLatex} />
              ) : (
                <span>{sinVal.toFixed(4)}</span>
              )}
            </div>
          </div>

          <div className="trig-stat-card cos-accent">
            <span className="readout-label">cos(θ) — Horizontal (x)</span>
            <div className="trig-stat-val">
              {matchedSpecial ? (
                <MathDisplay latex={matchedSpecial.cosLatex} />
              ) : (
                <span>{cosVal.toFixed(4)}</span>
              )}
            </div>
          </div>

          <div className="trig-stat-card tan-accent">
            <span className="readout-label">tan(θ) = sin(θ)/cos(θ)</span>
            <div className="trig-stat-val">
              {matchedSpecial ? (
                <MathDisplay latex={matchedSpecial.tanLatex} />
              ) : isTanUndefined ? (
                <span>undefined</span>
              ) : (
                <span>{tanVal.toFixed(4)}</span>
              )}
            </div>
          </div>
        </div>

        {/* Angle Slider & Wave Toggles */}
        <div className="trig-controls-bar">
          <div className="angle-slider-box">
            <div className="slider-header">
              <label htmlFor="theta-slider">
                Sweep Angle <strong>θ</strong> (0° to 360°)
              </label>
              <span className="slider-val">{angleDeg}°</span>
            </div>
            <input
              id="theta-slider"
              type="range"
              min={0}
              max={360}
              step={5}
              value={angleDeg}
              onChange={(e) => {
                setIsPlaying(false);
                setAngleDeg(parseInt(e.target.value, 10));
              }}
            />
          </div>

          <div className="wave-toggles">
            <label className="toggle-chip sin-chip">
              <input
                type="checkbox"
                checked={showSin}
                onChange={(e) => setShowSin(e.target.checked)}
              />
              sin(θ)
            </label>
            <label className="toggle-chip cos-chip">
              <input
                type="checkbox"
                checked={showCos}
                onChange={(e) => setShowCos(e.target.checked)}
              />
              cos(θ)
            </label>
            <label className="toggle-chip tan-chip">
              <input
                type="checkbox"
                checked={showTan}
                onChange={(e) => setShowTan(e.target.checked)}
              />
              tan(θ)
            </label>
          </div>
        </div>

        {/* Dual Synchronized Mafs Canvases */}
        <div className="dual-mafs-grid">
          <div className="mafs-frame">
            <div className="canvas-banner">Unit Circle: P(cos θ, sin θ)</div>
            <Mafs viewBox={{ x: [-1.45, 1.45], y: [-1.45, 1.45] }} preserveAspectRatio="contain" height={340}>
              <Coordinates.Cartesian subdivisions={2} />
              <Circle center={[0, 0]} radius={1} color="#64748b" />

              {/* Cosine horizontal leg */}
              <Line.Segment
                point1={[0, 0]}
                point2={[cosVal, 0]}
                color="#059669"
                weight={3}
              />

              {/* Sine vertical leg */}
              <Line.Segment
                point1={[cosVal, 0]}
                point2={[cosVal, sinVal]}
                color="#2563eb"
                weight={3}
              />

              {/* Radius vector */}
              <Line.Segment
                point1={[0, 0]}
                point2={[cosVal, sinVal]}
                color="#0f172a"
                weight={2.5}
              />

              <Point x={cosVal} y={sinVal} color="#2563eb" />
            </Mafs>
          </div>

          <div className="mafs-frame">
            <div className="canvas-banner">Unwrapped Waves over [0, 2π]</div>
            <Mafs viewBox={{ x: [-0.3, 6.6], y: [-2.2, 2.2] }} preserveAspectRatio={false} height={340}>
              <Coordinates.Cartesian subdivisions={2} />

              {/* Vertical angle cursor line */}
              <Line.Segment
                point1={[theta, -2.2]}
                point2={[theta, 2.2]}
                style="dashed"
                color="#94a3b8"
              />

              {showSin && (
                <>
                  <Plot.OfX y={(x) => Math.sin(x)} color="#2563eb" weight={2.5} />
                  <Point x={theta} y={sinVal} color="#2563eb" />
                </>
              )}

              {showCos && (
                <>
                  <Plot.OfX y={(x) => Math.cos(x)} color="#059669" weight={2.5} />
                  <Point x={theta} y={cosVal} color="#059669" />
                </>
              )}

              {showTan && (
                <>
                  <Plot.OfX
                    y={(x) => (Math.abs(Math.cos(x)) < 0.05 ? NaN : Math.tan(x))}
                    color="#d97706"
                    weight={2}
                  />
                  {!isTanUndefined && Math.abs(tanVal) <= 2.2 && (
                    <Point x={theta} y={tanVal} color="#d97706" />
                  )}
                </>
              )}
            </Mafs>
          </div>
        </div>

        {/* Interactive Trig Quadrant Challenge */}
        <div className="challenge-box">
          <div className="challenge-header">
            <div className="challenge-title-row">
              <Target size={18} />
              <strong>{activeChallenge.title}</strong>
            </div>
            <div className="challenge-switcher">
              {TRIG_CHALLENGES.map((ch, idx) => (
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
            Position <MathDisplay latex="\theta" /> on the unit circle to satisfy:{" "}
            <MathDisplay latex={activeChallenge.goalLatex} />
          </p>

          {isChallengeSolved ? (
            <div className="feedback-banner feedback-correct" style={{ marginTop: "0.75rem" }}>
              <CheckCircle2 size={20} />
              <div>
                <strong>Angle Verified!</strong>
                <p>You located the exact angle and quadrant satisfying both conditions.</p>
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
