import React, { useEffect, useMemo, useState } from "react";
import katex from "katex";
import { Mafs, Coordinates, Polyline, Theme } from "mafs";
import { Play, Pause, RotateCcw } from "lucide-react";
import type { FourierWaveformId, PdePresetId } from "@/types/math";
import { computeFourierAndPdeLocal } from "./universityMath";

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

const WAVEFORMS: { id: FourierWaveformId; label: string }[] = [
  { id: "square", label: "Square Wave (Gibbs)" },
  { id: "sawtooth", label: "Sawtooth Ramp" },
  { id: "triangle", label: "Triangle Wave" },
  { id: "rectified_sine", label: "Rectified |sin x|" },
  { id: "parabolic", label: "Parabolic Pulse" },
];

const PDES: { id: PdePresetId; label: string; paramLabel: string }[] = [
  { id: "heat_plucked", label: "1D Heat: Triangular Bar", paramLabel: "Diffusivity α" },
  { id: "heat_step", label: "1D Heat: Central Pulse", paramLabel: "Diffusivity α" },
  { id: "wave_plucked", label: "1D Wave: Plucked String", paramLabel: "Wave Speed c" },
  { id: "wave_standing", label: "1D Wave: Two-Mode Beat", paramLabel: "Wave Speed c" },
];

function splitTargetSegments(
  xs: number[],
  ys: number[],
  waveformId: FourierWaveformId
): [number, number][][] {
  if (waveformId !== "square") {
    return [xs.map((x, idx) => [x, ys[idx] ?? 0])];
  }
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i < xs.length; i++) {
    if (xs[i] < -1e-6) left.push([xs[i], ys[i]]);
    else if (xs[i] > 1e-6) right.push([xs[i], ys[i]]);
  }
  return [left, right].filter((seg) => seg.length > 1);
}

export const FourierPdeLab: React.FC = () => {
  const [activeMode, setActiveMode] = useState<"fourier" | "pde">("fourier");
  const [waveformId, setWaveformId] = useState<FourierWaveformId>("square");
  const [nTerms, setNTerms] = useState<number>(7);
  const [pdeId, setPdeId] = useState<PdePresetId>("heat_plucked");
  const [paramVal, setParamVal] = useState<number>(1.0);
  const [tVal, setTVal] = useState<number>(0.25);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Instant 0 ms exact Fourier & PDE modal computation (60 fps, zero server slot contention)
  const data = useMemo(
    () => computeFourierAndPdeLocal(waveformId, nTerms, pdeId, paramVal, tVal),
    [waveformId, nTerms, pdeId, paramVal, tVal]
  );

  // Smooth 60 fps requestAnimationFrame animation for 1D Heat cooling & Wave string oscillation
  useEffect(() => {
    if (!isPlaying || activeMode !== "pde") return;
    let rafId = 0;
    let lastTs = performance.now();
    const isHeat = pdeId.startsWith("heat_");
    const maxTime = isHeat ? 2.5 : 6.28;
    const rate = isHeat ? 0.45 : 1.05;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      setTVal((prev) => {
        const next = prev + dt * rate;
        return next > maxTime ? 0 : Number(next.toFixed(3));
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, activeMode, pdeId]);

  const fourierTargetSegments = useMemo(
    () => splitTargetSegments(data.fourier.x_grid, data.fourier.target_y, waveformId),
    [data.fourier, waveformId]
  );

  const fourierApproxPoints = useMemo<[number, number][]>(
    () => data.fourier.x_grid.map((x, idx) => [x, data.fourier.approx_y[idx] ?? 0]),
    [data.fourier]
  );

  const pdeInitialPoints = useMemo<[number, number][]>(
    () => data.pde.x_grid.map((x, idx) => [x, data.pde.u_initial[idx] ?? 0]),
    [data.pde]
  );

  const pdeCurrentPoints = useMemo<[number, number][]>(
    () => data.pde.x_grid.map((x, idx) => [x, data.pde.u_current[idx] ?? 0]),
    [data.pde]
  );

  const maxHarmonicAmp = useMemo(() => {
    if (data.fourier.harmonics.length === 0) return 1;
    return Math.max(0.01, ...data.fourier.harmonics.map((h) => h.amplitude));
  }, [data.fourier.harmonics]);

  const currentPdeMeta = PDES.find((p) => p.id === pdeId) ?? PDES[0];
  const isHeatPde = pdeId.startsWith("heat_");

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">University Analysis • Fourier Series &amp; 1D PDEs</span>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`tab-btn ${activeMode === "fourier" ? "active" : ""}`}
              onClick={() => {
                setIsPlaying(false);
                setActiveMode("fourier");
              }}
            >
              Mode 1: Fourier Series
            </button>
            <button
              type="button"
              className={`tab-btn ${activeMode === "pde" ? "active" : ""}`}
              onClick={() => setActiveMode("pde")}
            >
              Mode 2: 1D Heat &amp; Wave PDEs
            </button>
          </div>
        </div>

        <h2 className="problem-title">
          {activeMode === "fourier"
            ? "Fourier Harmonic Decomposition, Parseval Energy & Gibbs Overshoot"
            : "1D Heat Diffusion & Plucked Wave Equation Modal Evolution"}
        </h2>
        <p className="problem-prompt">
          {activeMode === "fourier"
            ? "Adjust truncation order N to watch partial sums S_N(x) converge to periodic signals and observe the ~9% Gibbs overshoot near jump discontinuities."
            : "Animate time t to watch high-frequency modes decay exponentially in the Heat equation or oscillate as standing harmonics on a plucked string."}
        </p>

        {activeMode === "fourier" ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
              gap: "1.25rem",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              <div className="function-selector-row" style={{ marginBottom: 0 }}>
                {WAVEFORMS.map((wf) => (
                  <button
                    key={wf.id}
                    type="button"
                    className={`mini-pill ${waveformId === wf.id ? "active" : ""}`}
                    onClick={() => setWaveformId(wf.id)}
                  >
                    {wf.label}
                  </button>
                ))}
              </div>

              <div className="trig-controls-bar" style={{ marginBottom: 0 }}>
                <div className="angle-slider-box">
                  <div className="slider-header">
                    <label htmlFor="fourier-n-slider">
                      Harmonic Truncation Order <strong>N</strong>
                    </label>
                    <span className="slider-val">N = {nTerms}</span>
                  </div>
                  <input
                    id="fourier-n-slider"
                    type="range"
                    min={1}
                    max={30}
                    value={nTerms}
                    onChange={(e) => setNTerms(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="mafs-frame">
                <Mafs viewBox={{ x: [-3.4, 3.4], y: [-1.5, 1.5] }} height={320}>
                  <Coordinates.Cartesian />
                  {fourierTargetSegments.map((seg, i) => (
                    <Polyline key={`ft-${i}`} points={seg} color="#94a3b8" weight={2} />
                  ))}
                  <Polyline points={fourierApproxPoints} color={Theme.blue} weight={3} />
                </Mafs>
              </div>

              <div className="basis-legend" style={{ fontSize: "0.82rem" }}>
                <span style={{ color: "#64748b" }}>━━ Exact Target f(x)</span>
                <span style={{ color: "#2563eb" }}>━━ Partial Sum S_N(x)</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div className="eigen-box">
                <div style={{ fontWeight: 700, marginBottom: "0.4rem" }}>{data.fourier.title}</div>
                <div style={{ overflowX: "auto" }}>
                  <MathFormula latex={data.fourier.piecewise_latex} display />
                </div>
              </div>

              <div className="trig-readout-grid" style={{ marginBottom: 0 }}>
                <div className="trig-stat-card sin-accent">
                  <span className="readout-label">a₀</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.95rem" }}>
                    <MathFormula latex={data.fourier.a0_latex} />
                  </div>
                </div>
                <div className="trig-stat-card cos-accent">
                  <span className="readout-label">aₙ</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.9rem", overflowX: "auto" }}>
                    <MathFormula latex={data.fourier.an_formula_latex} />
                  </div>
                </div>
                <div className="trig-stat-card tan-accent">
                  <span className="readout-label">bₙ</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.9rem", overflowX: "auto" }}>
                    <MathFormula latex={data.fourier.bn_formula_latex} />
                  </div>
                </div>
              </div>

              <div className="eigen-box" style={{ overflowX: "auto" }}>
                <span className="readout-label">Truncated Fourier Series</span>
                <MathFormula latex={data.fourier.series_latex} display />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.65rem" }}>
                <div className="trig-stat-card sin-accent">
                  <span className="readout-label">Parseval Energy Captured</span>
                  <div className="trig-stat-val">{data.fourier.parseval_ratio_pct.toFixed(2)}%</div>
                  <span className="quadrant-tag">
                    {data.fourier.parseval_partial.toFixed(4)} / {data.fourier.parseval_exact.toFixed(4)}
                  </span>
                </div>
                <div className="trig-stat-card tan-accent">
                  <span className="readout-label">
                    {waveformId === "square" || waveformId === "sawtooth"
                      ? "Gibbs Plateau Overshoot"
                      : "Max Uniform Error"}
                  </span>
                  <div className="trig-stat-val">{data.fourier.max_overshoot.toFixed(4)}</div>
                  <span className="quadrant-tag">
                    {waveformId === "square" || waveformId === "sawtooth"
                      ? `≈ ${((data.fourier.max_overshoot / 2) * 100).toFixed(1)}% of jump (limit ~8.95%)`
                      : "Uniformly convergent → 0"}
                  </span>
                </div>
              </div>

              <div className="eigen-box">
                <div className="readout-label" style={{ marginBottom: "0.45rem" }}>
                  Harmonic Amplitude Spectrum (|cₙ|)
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-end",
                    gap: "4px",
                    height: "84px",
                    padding: "0.35rem",
                    borderRadius: "6px",
                    border: "1px solid var(--border)",
                  }}
                >
                  {data.fourier.harmonics.map((h) => (
                    <div
                      key={h.n}
                      title={`n=${h.n}: aₙ=${h.an}, bₙ=${h.bn}, |cₙ|=${h.amplitude}`}
                      style={{
                        flex: 1,
                        height: `${Math.max(4, Math.round((h.amplitude / maxHarmonicAmp) * 100))}%`,
                        background: h.amplitude > 0.0001 ? "#2563eb" : "#94a3b8",
                        opacity: h.amplitude > 0.0001 ? 1 : 0.35,
                        borderRadius: "3px 3px 0 0",
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
              gap: "1.25rem",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
              <div className="function-selector-row" style={{ marginBottom: 0 }}>
                {PDES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mini-pill ${pdeId === item.id ? "active" : ""}`}
                    onClick={() => {
                      setIsPlaying(false);
                      setPdeId(item.id);
                      setTVal(0.0);
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="trig-controls-bar" style={{ marginBottom: 0 }}>
                <div className="angle-slider-box">
                  <div className="slider-header">
                    <label htmlFor="pde-param-slider">
                      <strong>{currentPdeMeta.paramLabel}</strong>
                    </label>
                    <span className="slider-val">{paramVal.toFixed(2)}</span>
                  </div>
                  <input
                    id="pde-param-slider"
                    type="range"
                    min={0.2}
                    max={3.0}
                    step={0.1}
                    value={paramVal}
                    onChange={(e) => setParamVal(Number(e.target.value))}
                  />
                </div>

                <div className="angle-slider-box">
                  <div className="slider-header">
                    <label htmlFor="pde-n-slider">
                      Modal Terms <strong>N</strong>
                    </label>
                    <span className="slider-val">N = {nTerms}</span>
                  </div>
                  <input
                    id="pde-n-slider"
                    type="range"
                    min={1}
                    max={25}
                    value={nTerms}
                    onChange={(e) => setNTerms(Number(e.target.value))}
                  />
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                <button
                  type="button"
                  className="verify-btn"
                  style={{ padding: "0.45rem 0.85rem", fontSize: "0.85rem" }}
                  onClick={() => setIsPlaying((p) => !p)}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? "Pause" : "Animate t"}
                </button>
                <button
                  type="button"
                  className="hint-toggle-btn"
                  onClick={() => {
                    setIsPlaying(false);
                    setTVal(0);
                  }}
                >
                  <RotateCcw size={14} />
                  t = 0
                </button>
                <label style={{ flex: 1, display: "flex", flexDirection: "column", fontSize: "0.84rem" }}>
                  <span>
                    Time: <strong>t = {tVal.toFixed(2)} s</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={isHeatPde ? 2.5 : 6.28}
                    step={0.02}
                    value={tVal}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setTVal(Number(e.target.value));
                    }}
                  />
                </label>
              </div>

              <div className="mafs-frame">
                <Mafs viewBox={{ x: [-0.2, 3.35], y: [-1.6, 1.8] }} height={320}>
                  <Coordinates.Cartesian />
                  <Polyline points={pdeInitialPoints} color="#94a3b8" weight={2} />
                  <Polyline points={pdeCurrentPoints} color={Theme.green} weight={3.2} />
                </Mafs>
              </div>

              <div className="basis-legend" style={{ fontSize: "0.82rem" }}>
                <span style={{ color: "#64748b" }}>━━ Initial u(x, 0)</span>
                <span style={{ color: "#15803d" }}>━━ Solution u(x, t)</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div className="eigen-box">
                <div style={{ fontWeight: 700, marginBottom: "0.4rem" }}>{data.pde.pde_title}</div>
                <div style={{ overflowX: "auto" }}>
                  <MathFormula latex={data.pde.pde_latex} display />
                </div>
              </div>

              <div className="eigen-box" style={{ overflowX: "auto" }}>
                <div className="readout-label" style={{ marginBottom: "0.25rem" }}>
                  Dirichlet Boundary &amp; Initial Conditions
                </div>
                <MathFormula latex={data.pde.bc_ic_latex} />
              </div>

              <div className="eigen-box" style={{ overflowX: "auto" }}>
                <div className="readout-label" style={{ marginBottom: "0.25rem" }}>
                  Separation of Variables Eigenfunction Series
                </div>
                <MathFormula latex={data.pde.modal_solution_latex} display />
              </div>

              <div className="trig-stat-card cos-accent">
                <span className="readout-label">Instantaneous L² Spatial Norm Energy</span>
                <div className="trig-stat-val">E(t) = {data.pde.modal_energy.toFixed(5)}</div>
                <span className="quadrant-tag">
                  {isHeatPde
                    ? "Monotonically dissipating via diffusion"
                    : "Oscillating between potential & kinetic energy"}
                </span>
              </div>

              <div className="eigen-box">
                <div className="readout-label" style={{ marginBottom: "0.4rem" }}>
                  Leading Eigenmode Amplitudes at t = {tVal.toFixed(2)} s
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.4rem", fontSize: "0.78rem" }}>
                  {data.pde.modal_weights.slice(0, 8).map((m) => (
                    <div
                      key={m.n}
                      style={{
                        padding: "0.4rem 0.5rem",
                        borderRadius: "6px",
                        border: "1px solid var(--border)",
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>n = {m.n}</div>
                      <div style={{ color: "var(--accent)", fontWeight: 600 }}>
                        {m.current_coeff.toFixed(4)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default FourierPdeLab;
