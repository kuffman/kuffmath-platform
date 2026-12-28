import React, { useEffect, useMemo, useState } from "react";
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
    const timer = window.setTimeout(() => {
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
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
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
                  {data?.conformal.w0 && !data.conformal.plot_clipped && (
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
                    <div>f(z₀) (Re, Im) = {data.conformal.w0?.join(", ") ?? (data.conformal.point_status === "singular" ? "undefined" : "unavailable")}
                      {data.conformal.plot_clipped && " (outside plot limit)"}</div>
                    {data.conformal.magnification === null
                      ? "No local scaling or rotation available"
                      : <>|f&apos;(z₀)| = {data.conformal.magnification} · Rotation {data.conformal.rotation_deg === null
                        ? "undefined" : data.conformal.rotation_deg + "°"}</>}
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
                    color={p.inside_contour === null ? "#b45309" : p.inside_contour ? "#dc2626" : "#94a3b8"}
                  />
                ))}
              </Mafs>
            </div>

            <div style={{ display: "flex", gap: "1rem", fontSize: "0.82rem", color: "#475569" }}>
              <span><strong style={{ color: "#7c3aed" }}>◯</strong> Positively Oriented Contour C</span>
              <span><strong style={{ color: "#dc2626" }}>●</strong> Enclosed Pole</span>
              <span><strong style={{ color: "#94a3b8" }}>●</strong> Exterior Pole</span>
              <span><strong style={{ color: "#b45309" }}>●</strong> On or near C</span>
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
                  {data.contour.integral_status === "defined" &&
                    data.contour.integral_re !== null && data.contour.integral_im !== null ? (
                    <>
                      <strong>Residue theorem · poles enclosed {data.contour.enclosed_count}</strong>
                      <MathFormula
                        latex={String.raw`\oint_C g(z)\,dz = 2\pi i \sum_{z_k \in \text{int}(C)} \operatorname{Res}(g, z_k) = ${data.contour.integral_latex}`}
                        display
                      />
                      <div>Numeric value: {data.contour.integral_re} {data.contour.integral_im >= 0 ? "+" : "−"}{" "}
                        {Math.abs(data.contour.integral_im)}i</div>
                    </>
                  ) : (
                    <div role="status">
                      {data.contour.integral_status === "undefined"
                        ? "Undefined integral. A pole lies on C."
                        : "Indeterminate integral. A pole is too close to C."}
                      {" "}Move the centre or change the radius.
                    </div>
                  )}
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
                          {{ inside: "Inside C", outside: "Outside C", on_contour: "On C", near_contour: "Near C" }[p.position]}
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
