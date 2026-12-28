import React, { useEffect, useMemo, useRef, useState } from "react";
import katex from "katex";
import { Mafs, Coordinates, Polyline, Point, Vector, Theme, useMovablePoint } from "mafs";
import { RotateCcw } from "lucide-react";
import type { ConformalMapId, ContourPresetId } from "@/types/math";
import { computeComplexLocal, evalConformalMap } from "./universityMath";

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

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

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

  // Instant 0 ms conformal warping & Cauchy Residue calculation
  const data = useMemo(
    () =>
      computeComplexLocal({
        map_id: mapId,
        x0,
        y0,
        grid_radius: gridRadius,
        contour_id: contourId,
        contour_x: contourX,
        contour_y: contourY,
        contour_r: contourR,
      }),
    [mapId, x0, y0, gridRadius, contourId, contourX, contourY, contourR]
  );

  // Draggable z0 probe on z-plane
  const movableZ0 = useMovablePoint([x0, y0], {
    color: "#dc2626",
    constrain: ([nx, ny]) => [
      Number(clamp(nx, -2.0, 2.0).toFixed(2)),
      Number(clamp(ny, -2.0, 2.0).toFixed(2)),
    ],
  });
  const prevZRef = useRef<[number, number]>([x0, y0]);
  useEffect(() => {
    const [dx, dy] = movableZ0.point;
    if (Math.abs(dx - prevZRef.current[0]) > 1e-4 || Math.abs(dy - prevZRef.current[1]) > 1e-4) {
      prevZRef.current = [dx, dy];
      setX0(dx);
      setY0(dy);
    }
  }, [movableZ0.point]);

  const setProbeZ = (nx: number, ny: number) => {
    const rx = Number(clamp(nx, -2.0, 2.0).toFixed(2));
    const ry = Number(clamp(ny, -2.0, 2.0).toFixed(2));
    prevZRef.current = [rx, ry];
    movableZ0.setPoint([rx, ry]);
    setX0(rx);
    setY0(ry);
  };

  // Draggable contour center on contour plane
  const movableCenter = useMovablePoint([contourX, contourY], {
    color: "#7c3aed",
    constrain: ([nx, ny]) => [
      Number(clamp(nx, -2.5, 2.5).toFixed(2)),
      Number(clamp(ny, -2.5, 2.5).toFixed(2)),
    ],
  });
  const prevCRef = useRef<[number, number]>([contourX, contourY]);
  useEffect(() => {
    const [dx, dy] = movableCenter.point;
    if (Math.abs(dx - prevCRef.current[0]) > 1e-4 || Math.abs(dy - prevCRef.current[1]) > 1e-4) {
      prevCRef.current = [dx, dy];
      setContourX(dx);
      setContourY(dy);
    }
  }, [movableCenter.point]);

  const setContourCenter = (nx: number, ny: number) => {
    const rx = Number(clamp(nx, -2.5, 2.5).toFixed(2));
    const ry = Number(clamp(ny, -2.5, 2.5).toFixed(2));
    prevCRef.current = [rx, ry];
    movableCenter.setPoint([rx, ry]);
    setContourX(rx);
    setContourY(ry);
  };

  // Local orthogonal tangent arrows at z0 and their mapped images at w0
  const mappedTangents = useMemo(() => {
    const w0 = data.conformal.w0;
    if (!w0 || data.conformal.plot_clipped) return null;
    const eps = 0.02;
    const wh = evalConformalMap(mapId, [x0 + eps, y0]);
    const wv = evalConformalMap(mapId, [x0, y0 + eps]);
    if (!wh || !wv) return null;
    const scale = 0.55;
    const dhx = (wh[0] - w0[0]) / eps;
    const dhy = (wh[1] - w0[1]) / eps;
    const dvx = (wv[0] - w0[0]) / eps;
    const dvy = (wv[1] - w0[1]) / eps;
    const mh = Math.hypot(dhx, dhy);
    const mv = Math.hypot(dvx, dvy);
    if (mh < 1e-5 || mv < 1e-5) return null;
    const lenH = Math.min(1.1, Math.max(0.35, mh * scale));
    const lenV = Math.min(1.1, Math.max(0.35, mv * scale));
    return {
      tipH: [w0[0] + (dhx / mh) * lenH, w0[1] + (dhy / mh) * lenH] as [number, number],
      tipV: [w0[0] + (dvx / mv) * lenV, w0[1] + (dvy / mv) * lenV] as [number, number],
    };
  }, [data.conformal.w0, data.conformal.plot_clipped, mapId, x0, y0]);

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
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">University Complex Analysis • Conformal Maps &amp; Residues</span>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`tab-btn ${activeMode === "conformal" ? "active" : ""}`}
              onClick={() => setActiveMode("conformal")}
            >
              Mode 1: Conformal Mapping w = f(z)
            </button>
            <button
              type="button"
              className={`tab-btn ${activeMode === "contour" ? "active" : ""}`}
              onClick={() => setActiveMode("contour")}
            >
              Mode 2: Poles &amp; Residue Contours
            </button>
          </div>
        </div>

        <h2 className="problem-title">
          {activeMode === "conformal"
            ? "Holomorphic Grid Warping & Cauchy–Riemann Conformality"
            : "Singularities, Enclosed Poles & Cauchy Residue Theorem"}
        </h2>
        <p className="problem-prompt">
          {activeMode === "conformal"
            ? "Drag the red probe z₀ directly on the z-plane to see how orthogonal grid lines and tangent arrows map to the w-plane (90° angles are preserved whenever f is holomorphic with f′(z₀) ≠ 0)."
            : "Drag the purple center of contour C (or adjust radius R) to enclose or exclude poles and evaluate ∮ g(z) dz = 2πi ∑ Res(g, zₖ) instantaneously."}
        </p>

        {activeMode === "conformal" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div className="function-selector-row" style={{ marginBottom: 0 }}>
              {CONFORMAL_MAPS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mini-pill ${mapId === m.id ? "active" : ""}`}
                  onClick={() => setMapId(m.id)}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                className="hint-toggle-btn"
                style={{ marginLeft: "auto" }}
                onClick={() => {
                  setProbeZ(0.8, 0.6);
                  setGridRadius(0.7);
                }}
              >
                <RotateCcw size={14} /> Reset z₀
              </button>
            </div>

            <div className="trig-controls-bar" style={{ marginBottom: 0 }}>
              <div className="angle-slider-box">
                <div className="slider-header">
                  <label htmlFor="cpx-x0">Probe Re(z₀) = x₀</label>
                  <span className="slider-val">{x0.toFixed(2)}</span>
                </div>
                <input
                  id="cpx-x0"
                  type="range"
                  min={-2.0}
                  max={2.0}
                  step={0.1}
                  value={x0}
                  onChange={(e) => setProbeZ(Number(e.target.value), y0)}
                />
              </div>

              <div className="angle-slider-box">
                <div className="slider-header">
                  <label htmlFor="cpx-y0">Probe Im(z₀) = y₀</label>
                  <span className="slider-val">{y0.toFixed(2)}</span>
                </div>
                <input
                  id="cpx-y0"
                  type="range"
                  min={-2.0}
                  max={2.0}
                  step={0.1}
                  value={y0}
                  onChange={(e) => setProbeZ(x0, Number(e.target.value))}
                />
              </div>

              <div className="angle-slider-box">
                <div className="slider-header">
                  <label htmlFor="cpx-r">Grid Half-Width r</label>
                  <span className="slider-val">{gridRadius.toFixed(2)}</span>
                </div>
                <input
                  id="cpx-r"
                  type="range"
                  min={0.3}
                  max={1.4}
                  step={0.1}
                  value={gridRadius}
                  onChange={(e) => setGridRadius(Number(e.target.value))}
                />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
                gap: "1rem",
              }}
            >
              <div className="mafs-frame">
                <div className="canvas-banner">Domain z-Plane (z = x + iy) · Drag red probe z₀</div>
                <Mafs viewBox={{ x: [-3.2, 3.2], y: [-3.2, 3.2] }} height={300}>
                  <Coordinates.Cartesian />
                  {data.conformal.curves.map((c, idx) =>
                    c.z_points.length > 1 ? (
                      <Polyline
                        key={`z-${idx}`}
                        points={c.z_points as [number, number][]}
                        color={c.family === "horizontal" ? Theme.blue : "#0d9488"}
                        weight={2}
                      />
                    ) : null
                  )}
                  <Vector tail={[x0, y0]} tip={[x0 + 0.55, y0]} color="#2563eb" weight={2.6} />
                  <Vector tail={[x0, y0]} tip={[x0, y0 + 0.55]} color="#0d9488" weight={2.6} />
                  {movableZ0.element}
                </Mafs>
              </div>

              <div className="mafs-frame">
                <div className="canvas-banner">Codomain w-Plane (w = u + iv = f(z))</div>
                <Mafs viewBox={{ x: [-4.0, 4.0], y: [-4.0, 4.0] }} height={300}>
                  <Coordinates.Cartesian />
                  {data.conformal.curves.map((c, idx) =>
                    c.w_points.length > 1 ? (
                      <Polyline
                        key={`w-${idx}`}
                        points={c.w_points as [number, number][]}
                        color={c.family === "horizontal" ? Theme.blue : "#0d9488"}
                        weight={2.2}
                      />
                    ) : null
                  )}
                  {data.conformal.w0 && !data.conformal.plot_clipped && mappedTangents && (
                    <>
                      <Vector
                        tail={[data.conformal.w0[0], data.conformal.w0[1]]}
                        tip={mappedTangents.tipH}
                        color="#2563eb"
                        weight={2.8}
                      />
                      <Vector
                        tail={[data.conformal.w0[0], data.conformal.w0[1]]}
                        tip={mappedTangents.tipV}
                        color="#0d9488"
                        weight={2.8}
                      />
                    </>
                  )}
                  {data.conformal.w0 && !data.conformal.plot_clipped && (
                    <Point x={data.conformal.w0[0]} y={data.conformal.w0[1]} color="#dc2626" />
                  )}
                </Mafs>
              </div>
            </div>

            <div className="basis-legend" style={{ fontSize: "0.82rem" }}>
              <span style={{ color: "#2563eb" }}>━━ Horizontal Im(z) = const</span>
              <span style={{ color: "#0d9488" }}>━━ Vertical Re(z) = const</span>
              <span style={{ color: "#dc2626" }}>● Probe z₀ → w₀ (with orthogonal tangent vectors)</span>
            </div>

            <div className="eigen-box" style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                <strong>{data.conformal.title}</strong>
                <span
                  className={`mark-badge ${data.conformal.is_holomorphic ? "pass" : "fail"}`}
                >
                  {data.conformal.cr_verdict}
                </span>
              </div>

              <div className="trig-readout-grid" style={{ marginBottom: 0 }}>
                <div className="trig-stat-card sin-accent">
                  <span className="readout-label">Mapping &amp; Derivative</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.9rem", overflowX: "auto" }}>
                    <MathFormula latex={data.conformal.f_latex} /> &nbsp;|&nbsp;{" "}
                    <MathFormula latex={data.conformal.derivative_latex} />
                  </div>
                </div>

                <div className="trig-stat-card cos-accent">
                  <span className="readout-label">Real &amp; Imaginary Components</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.88rem", overflowX: "auto" }}>
                    u = <MathFormula latex={data.conformal.u_latex} />, &nbsp;v ={" "}
                    <MathFormula latex={data.conformal.v_latex} />
                  </div>
                </div>

                <div className="trig-stat-card tan-accent">
                  <span className="readout-label">Local Scaling &amp; Rotation at z₀</span>
                  <div className="trig-stat-val" style={{ fontSize: "0.88rem" }}>
                    <div>
                      f(z₀) ={" "}
                      {data.conformal.w0
                        ? `${data.conformal.w0[0].toFixed(3)} ${data.conformal.w0[1] >= 0 ? "+" : "−"} ${Math.abs(data.conformal.w0[1]).toFixed(3)}i`
                        : data.conformal.point_status === "singular"
                          ? "undefined (pole)"
                          : "unavailable"}
                      {data.conformal.plot_clipped ? " (outside plot)" : ""}
                    </div>
                    <span className="quadrant-tag">
                      {data.conformal.magnification === null
                        ? "No complex derivative at z₀"
                        : `|f′(z₀)| = ${data.conformal.magnification.toFixed(3)} · Rotation ${
                            data.conformal.rotation_deg === null
                              ? "undefined"
                              : `${data.conformal.rotation_deg.toFixed(1)}°`
                          }`}
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "0.5rem",
                  paddingTop: "0.4rem",
                  borderTop: "1px solid var(--border)",
                  fontSize: "0.85rem",
                  overflowX: "auto",
                }}
              >
                <div>
                  <span className="readout-label">uₓ =</span>
                  <MathFormula latex={data.conformal.ux_latex} />
                </div>
                <div>
                  <span className="readout-label">vᵧ =</span>
                  <MathFormula latex={data.conformal.vy_latex} />
                </div>
                <div>
                  <span className="readout-label">uᵧ =</span>
                  <MathFormula latex={data.conformal.uy_latex} />
                </div>
                <div>
                  <span className="readout-label">vₓ =</span>
                  <MathFormula latex={data.conformal.vx_latex} />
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
                {CONTOUR_PRESETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`mini-pill ${contourId === item.id ? "active" : ""}`}
                    onClick={() => setContourId(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="trig-controls-bar" style={{ marginBottom: 0 }}>
                <div className="angle-slider-box">
                  <div className="slider-header">
                    <label htmlFor="cnt-x">Center Re(c)</label>
                    <span className="slider-val">{contourX.toFixed(2)}</span>
                  </div>
                  <input
                    id="cnt-x"
                    type="range"
                    min={-2.5}
                    max={2.5}
                    step={0.1}
                    value={contourX}
                    onChange={(e) => setContourCenter(Number(e.target.value), contourY)}
                  />
                </div>

                <div className="angle-slider-box">
                  <div className="slider-header">
                    <label htmlFor="cnt-y">Center Im(c)</label>
                    <span className="slider-val">{contourY.toFixed(2)}</span>
                  </div>
                  <input
                    id="cnt-y"
                    type="range"
                    min={-2.5}
                    max={2.5}
                    step={0.1}
                    value={contourY}
                    onChange={(e) => setContourCenter(contourX, Number(e.target.value))}
                  />
                </div>

                <div className="angle-slider-box">
                  <div className="slider-header">
                    <label htmlFor="cnt-r">Radius R</label>
                    <span className="slider-val">{contourR.toFixed(2)}</span>
                  </div>
                  <input
                    id="cnt-r"
                    type="range"
                    min={0.3}
                    max={3.0}
                    step={0.1}
                    value={contourR}
                    onChange={(e) => setContourR(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="mafs-frame">
                <div className="canvas-banner">Complex z-Plane · Drag purple contour center</div>
                <Mafs viewBox={{ x: [-3.5, 3.5], y: [-3.5, 3.5] }} height={320}>
                  <Coordinates.Cartesian />
                  <Polyline points={contourCirclePoints} color="#7c3aed" weight={3} />
                  {/* Counter-clockwise orientation arrow at rightmost point of C */}
                  <Vector
                    tail={[contourX + contourR, contourY - 0.05]}
                    tip={[contourX + contourR, contourY + 0.45]}
                    color="#7c3aed"
                    weight={2.5}
                  />
                  {data.contour.poles.map((p, idx) => (
                    <Point
                      key={idx}
                      x={p.x}
                      y={p.y}
                      color={
                        p.inside_contour === null
                          ? "#b45309"
                          : p.inside_contour
                            ? "#dc2626"
                            : "#94a3b8"
                      }
                    />
                  ))}
                  {movableCenter.element}
                </Mafs>
              </div>

              <div className="basis-legend" style={{ fontSize: "0.8rem" }}>
                <span style={{ color: "#7c3aed" }}>◯ Positively Oriented C (CCW)</span>
                <span style={{ color: "#dc2626" }}>● Enclosed Pole</span>
                <span style={{ color: "#64748b" }}>● Exterior Pole</span>
                <span style={{ color: "#b45309" }}>● On / Near C</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              <div className="eigen-box">
                <div style={{ fontWeight: 700, marginBottom: "0.4rem" }}>{data.contour.title}</div>
                <div style={{ overflowX: "auto" }}>
                  <MathFormula latex={data.contour.integrand_latex} display />
                </div>
              </div>

              <div className="eigen-box" style={{ overflowX: "auto" }}>
                {data.contour.integral_status === "defined" &&
                data.contour.integral_re !== null &&
                data.contour.integral_im !== null &&
                data.contour.integral_latex !== null ? (
                  <>
                    <div className="readout-label">
                      Residue Theorem · Poles Enclosed: {data.contour.enclosed_count}
                    </div>
                    <MathFormula
                      latex={String.raw`\oint_C g(z)\,dz = 2\pi i \sum_{z_k \in \text{int}(C)} \operatorname{Res}(g, z_k) = ${data.contour.integral_latex}`}
                      display
                    />
                    <div style={{ fontSize: "0.88rem", fontWeight: 600 }}>
                      Numeric value: {data.contour.integral_re.toFixed(4)}{" "}
                      {data.contour.integral_im >= 0 ? "+" : "−"}{" "}
                      {Math.abs(data.contour.integral_im).toFixed(4)}i
                    </div>
                  </>
                ) : (
                  <div role="status" className="feedback-banner feedback-indeterminate" style={{ marginTop: 0 }}>
                    <div>
                      <strong>
                        {data.contour.integral_status === "undefined"
                          ? "Undefined integral: a pole lies directly on C."
                          : "Indeterminate integral: a pole is too close to C."}
                      </strong>
                      <p>Drag the contour center or adjust radius R slightly away from the singularity.</p>
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
                <div className="readout-label">Singularity &amp; Residue Breakdown</div>
                {data.contour.poles.map((p, idx) => (
                  <div
                    key={idx}
                    className={`marking-item ${p.inside_contour ? "mark-fail" : ""}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.6rem 0.8rem",
                      fontSize: "0.86rem",
                    }}
                  >
                    <div>
                      <strong>{p.label}</strong> (order {p.order}) —{" "}
                      <span style={{ fontWeight: 600 }}>
                        {{
                          inside: "Inside C",
                          outside: "Outside C",
                          on_contour: "On C",
                          near_contour: "Near C",
                        }[p.position]}
                      </span>
                    </div>
                    <div>
                      Res = <MathFormula latex={p.residue_latex} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ComplexAnalysisLab;
