import React, { useEffect, useMemo, useState } from "react";
import katex from "katex";
import { Mafs, Coordinates, Polyline, Theme } from "mafs";
import { analyzeFourierAndPde } from "@/services/casApi";
import type {
  FourierPdeResponse,
  FourierWaveformId,
  PdePresetId,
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

export const FourierPdeLab: React.FC = () => {
  const [activeMode, setActiveMode] = useState<"fourier" | "pde">("fourier");
  const [waveformId, setWaveformId] = useState<FourierWaveformId>("square");
  const [nTerms, setNTerms] = useState<number>(7);
  const [pdeId, setPdeId] = useState<PdePresetId>("heat_plucked");
  const [paramVal, setParamVal] = useState<number>(1.0);
  const [tVal, setTVal] = useState<number>(0.25);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [data, setData] = useState<FourierPdeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPlaying || activeMode !== "pde" || loading) return;
    const timer = window.setTimeout(() => {
      setTVal((prev) => {
        const next = prev + 0.08;
        return next > 4.0 ? 0.0 : Number(next.toFixed(2));
      });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeMode, loading, tVal]);

  useEffect(() => {
    let cancelled = false;
    const delay = isPlaying ? 0 : 160;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);

      analyzeFourierAndPde(waveformId, nTerms, pdeId, paramVal, tVal)
        .then((res) => {
          if (!cancelled) {
            setData(res);
            setLoading(false);
          }
        })
        .catch((err: Error) => {
          if (!cancelled) {
            setError(err.message || "Failed to evaluate Fourier/PDE model.");
            setLoading(false);
          }
        });
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [waveformId, nTerms, pdeId, paramVal, tVal, isPlaying]);

  const fourierTargetPoints = useMemo<[number, number][]>(() => {
    if (!data) return [];
    return data.fourier.x_grid.map((x, idx) => [x, data.fourier.target_y[idx] ?? 0]);
  }, [data]);

  const fourierApproxPoints = useMemo<[number, number][]>(() => {
    if (!data) return [];
    return data.fourier.x_grid.map((x, idx) => [x, data.fourier.approx_y[idx] ?? 0]);
  }, [data]);

  const pdeInitialPoints = useMemo<[number, number][]>(() => {
    if (!data) return [];
    return data.pde.x_grid.map((x, idx) => [x, data.pde.u_initial[idx] ?? 0]);
  }, [data]);

  const pdeCurrentPoints = useMemo<[number, number][]>(() => {
    if (!data) return [];
    return data.pde.x_grid.map((x, idx) => [x, data.pde.u_current[idx] ?? 0]);
  }, [data]);

  const maxHarmonicAmp = useMemo(() => {
    if (!data || data.fourier.harmonics.length === 0) return 1;
    return Math.max(0.01, ...data.fourier.harmonics.map((h) => h.amplitude));
  }, [data]);

  const currentPdeMeta = PDES.find((p) => p.id === pdeId) ?? PDES[0];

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
            Fourier Series &amp; 1D Partial Differential Equations Lab
          </h2>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "#94a3b8" }}>
            Symbolic SymPy Harmonic Decomposition, Parseval Energy &amp; Heat/Wave Modal Evolution
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveMode("fourier");
            }}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              border: "none",
              cursor: "pointer",
              fontWeight: 600,
              background: activeMode === "fourier" ? "#38bdf8" : "#1e293b",
              color: activeMode === "fourier" ? "#0f172a" : "#e2e8f0",
            }}
          >
            Mode 1: Fourier Series
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("pde")}
            style={{
              padding: "0.5rem 0.9rem",
              borderRadius: "8px",
              border: "none",
              cursor: "pointer",
              fontWeight: 600,
              background: activeMode === "pde" ? "#38bdf8" : "#1e293b",
              color: activeMode === "pde" ? "#0f172a" : "#e2e8f0",
            }}
          >
            Mode 2: 1D Heat &amp; Wave PDEs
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

      {activeMode === "fourier" ? (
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
              {WAVEFORMS.map((wf) => (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => setWaveformId(wf.id)}
                  style={{
                    padding: "0.35rem 0.7rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                    fontWeight: waveformId === wf.id ? 700 : 500,
                    background: waveformId === wf.id ? "#1d4ed8" : "#f8fafc",
                    color: waveformId === wf.id ? "#ffffff" : "#1e293b",
                  }}
                >
                  {wf.label}
                </button>
              ))}
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.9rem" }}>
              <span>
                Harmonic Truncation Order: <strong>N = {nTerms}</strong>
              </span>
              <input
                type="range"
                min={1}
                max={25}
                value={nTerms}
                onChange={(e) => setNTerms(Number(e.target.value))}
              />
            </label>

            <div style={{ borderRadius: "10px", overflow: "hidden", border: "1px solid #cbd5e1" }}>
              <Mafs viewBox={{ x: [-3.4, 3.4], y: [-1.5, 1.5] }} height={320}>
                <Coordinates.Cartesian />
                {fourierTargetPoints.length > 0 && (
                  <Polyline points={fourierTargetPoints} color="#94a3b8" weight={2} />
                )}
                {fourierApproxPoints.length > 0 && (
                  <Polyline points={fourierApproxPoints} color={Theme.blue} weight={3} />
                )}
              </Mafs>
            </div>

            <div style={{ display: "flex", gap: "1rem", fontSize: "0.82rem", color: "#475569" }}>
              <span>
                <strong style={{ color: "#94a3b8" }}>━━</strong> Exact Target f(x)
              </span>
              <span>
                <strong style={{ color: "#2563eb" }}>━━</strong> Partial Sum S_N(x)
              </span>
              {loading && <span>Syncing SymPy...</span>}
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
                    {data.fourier.title}
                  </h3>
                  <div style={{ marginTop: "0.5rem", padding: "0.6rem", background: "#f8fafc", borderRadius: "8px" }}>
                    <MathFormula latex={data.fourier.piecewise_latex} display />
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "0.5rem",
                    background: "#f1f5f9",
                    padding: "0.65rem",
                    borderRadius: "8px",
                    fontSize: "0.85rem",
                  }}
                >
                  <div>
                    <div style={{ color: "#64748b", fontSize: "0.75rem" }}>a_0</div>
                    <MathFormula latex={data.fourier.a0_latex} />
                  </div>
                  <div>
                    <div style={{ color: "#64748b", fontSize: "0.75rem" }}>a_n</div>
                    <MathFormula latex={data.fourier.an_formula_latex} />
                  </div>
                  <div>
                    <div style={{ color: "#64748b", fontSize: "0.75rem" }}>b_n</div>
                    <MathFormula latex={data.fourier.bn_formula_latex} />
                  </div>
                </div>

                <div style={{ padding: "0.5rem", background: "#eff6ff", borderRadius: "8px", overflowX: "auto" }}>
                  <MathFormula latex={data.fourier.series_latex} display />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem", fontSize: "0.85rem" }}>
                  <div style={{ padding: "0.65rem", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                    <div style={{ color: "#64748b", fontSize: "0.75rem" }}>Parseval Energy Captured</div>
                    <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#0f172a" }}>
                      {data.fourier.parseval_ratio_pct}%
                    </div>
                    <div style={{ color: "#64748b", fontSize: "0.75rem" }}>
                      {data.fourier.parseval_partial} / {data.fourier.parseval_exact}
                    </div>
                  </div>
                  <div style={{ padding: "0.65rem", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                    <div style={{ color: "#64748b", fontSize: "0.75rem" }}>Max Interior Deviation</div>
                    <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#0f172a" }}>
                      {data.fourier.max_overshoot}
                    </div>
                    <div style={{ color: "#64748b", fontSize: "0.75rem" }}>
                      {waveformId === "square" || waveformId === "sawtooth"
                        ? "Gibbs ~9% jump overshoot"
                        : "Uniformly convergent"}
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.4rem", color: "#334155" }}>
                    Harmonic Amplitude Spectrum (|c_n|)
                  </div>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "80px", padding: "0.4rem", background: "#f8fafc", borderRadius: "8px" }}>
                    {data.fourier.harmonics.map((h) => (
                      <div
                        key={h.n}
                        title={`n=${h.n}: an=${h.an}, bn=${h.bn}`}
                        style={{
                          flex: 1,
                          height: `${Math.max(4, Math.round((h.amplitude / maxHarmonicAmp) * 100))}%`,
                          background: h.amplitude > 0.0001 ? "#2563eb" : "#cbd5e1",
                          borderRadius: "3px 3px 0 0",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}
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
              {PDES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPdeId(item.id);
                    setTVal(0.0);
                  }}
                  style={{
                    padding: "0.35rem 0.7rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                    fontWeight: pdeId === item.id ? 700 : 500,
                    background: pdeId === item.id ? "#0f766e" : "#f8fafc",
                    color: pdeId === item.id ? "#ffffff" : "#1e293b",
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.85rem" }}>
                <span>
                  {currentPdeMeta.paramLabel}: <strong>{paramVal.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  value={paramVal}
                  onChange={(e) => setParamVal(Number(e.target.value))}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.85rem" }}>
                <span>
                  Modal Terms: <strong>N = {nTerms}</strong>
                </span>
                <input
                  type="range"
                  min={1}
                  max={25}
                  value={nTerms}
                  onChange={(e) => setNTerms(Number(e.target.value))}
                />
              </label>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                style={{
                  padding: "0.45rem 0.85rem",
                  borderRadius: "8px",
                  border: "none",
                  background: isPlaying ? "#dc2626" : "#0f766e",
                  color: "#ffffff",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {isPlaying ? "Pause" : "Animate t"}
              </button>
              <label style={{ flex: 1, display: "flex", flexDirection: "column", fontSize: "0.85rem" }}>
                <span>
                  Time: <strong>t = {tVal.toFixed(2)} s</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={4.0}
                  step={0.05}
                  value={tVal}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setTVal(Number(e.target.value));
                  }}
                />
              </label>
            </div>

            <div style={{ borderRadius: "10px", overflow: "hidden", border: "1px solid #cbd5e1" }}>
              <Mafs viewBox={{ x: [-0.2, 3.35], y: [-1.6, 1.8] }} height={320}>
                <Coordinates.Cartesian />
                {pdeInitialPoints.length > 0 && (
                  <Polyline points={pdeInitialPoints} color="#94a3b8" weight={2} />
                )}
                {pdeCurrentPoints.length > 0 && (
                  <Polyline points={pdeCurrentPoints} color={Theme.green} weight={3} />
                )}
              </Mafs>
            </div>

            <div style={{ display: "flex", gap: "1rem", fontSize: "0.82rem", color: "#475569" }}>
              <span>
                <strong style={{ color: "#94a3b8" }}>━━</strong> Initial u(x, 0)
              </span>
              <span>
                <strong style={{ color: "#15803d" }}>━━</strong> Solution u(x, t)
              </span>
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
                    {data.pde.pde_title}
                  </h3>
                  <div style={{ marginTop: "0.5rem", padding: "0.6rem", background: "#f8fafc", borderRadius: "8px" }}>
                    <MathFormula latex={data.pde.pde_latex} display />
                  </div>
                </div>

                <div style={{ padding: "0.6rem", background: "#f1f5f9", borderRadius: "8px", fontSize: "0.85rem" }}>
                  <div style={{ color: "#64748b", fontSize: "0.75rem", marginBottom: "0.25rem" }}>
                    Dirichlet Boundary &amp; Initial Conditions
                  </div>
                  <MathFormula latex={data.pde.bc_ic_latex} />
                </div>

                <div style={{ padding: "0.6rem", background: "#ecfdf5", borderRadius: "8px", overflowX: "auto" }}>
                  <div style={{ color: "#065f46", fontSize: "0.75rem", marginBottom: "0.25rem" }}>
                    Separation of Variables Eigenfunction Series
                  </div>
                  <MathFormula latex={data.pde.modal_solution_latex} display />
                </div>

                <div style={{ padding: "0.65rem", border: "1px solid #e2e8f0", borderRadius: "8px", fontSize: "0.85rem" }}>
                  <div style={{ color: "#64748b", fontSize: "0.75rem" }}>Instantaneous L2 Spatial Norm Energy</div>
                  <div style={{ fontWeight: 700, fontSize: "1.1rem", color: "#0f172a" }}>
                    E(t) = {data.pde.modal_energy}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: "0.82rem", fontWeight: 600, marginBottom: "0.35rem", color: "#334155" }}>
                    Leading Eigenmode Amplitudes at t = {tVal.toFixed(2)}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.4rem", fontSize: "0.78rem" }}>
                    {data.pde.modal_weights.slice(0, 8).map((m) => (
                      <div key={m.n} style={{ padding: "0.45rem", background: "#f8fafc", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                        <div style={{ fontWeight: 700 }}>n = {m.n}</div>
                        <div style={{ color: "#0f766e" }}>{m.current_coeff}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default FourierPdeLab;
