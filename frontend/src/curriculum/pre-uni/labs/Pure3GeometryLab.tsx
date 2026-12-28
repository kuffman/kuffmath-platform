import { useEffect, useMemo, useRef, useState } from "react";
import { Compass, RotateCcw } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";

type GeoTab = "vectors" | "argand";
type Vec3 = [number, number, number];
type ArgandMode = "circle" | "bisector" | "ray" | "combined";

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

interface LinePreset {
  label: string;
  a1: Vec3;
  d1: Vec3;
  a2: Vec3;
  d2: Vec3;
}

const VECTOR_PRESETS: Record<string, LinePreset> = {
  intersect: { label: "Intersecting Lines", a1: [1, 0, -1], d1: [1, 2, 1], a2: [4, 2, 2], d2: [-1, 1, -1] },
  skew: { label: "Skew Lines", a1: [-2, 0, 1], d1: [1, 1, 0], a2: [0, -1, -1], d2: [0, 1, 1] },
  parallel: { label: "Parallel Lines", a1: [-1, 1, 0], d1: [1, 2, -1], a2: [2, 0, 2], d2: [2, 4, -2] },
  perp: { label: "Perpendicular & Intersecting", a1: [0, 0, 0], d1: [1, 1, 0], a2: [2, 0, 0], d2: [-1, 1, 0] },
};

export function Pure3GeometryLab() {
  const [tab, setTab] = useState<GeoTab>("vectors");

  // Tab 1: 3D Vector Lines (P3.7)
  const [a1, setA1] = useState<Vec3>(VECTOR_PRESETS.intersect.a1);
  const [d1, setD1] = useState<Vec3>(VECTOR_PRESETS.intersect.d1);
  const [a2, setA2] = useState<Vec3>(VECTOR_PRESETS.intersect.a2);
  const [d2, setD2] = useState<Vec3>(VECTOR_PRESETS.intersect.d2);
  const [yaw, setYaw] = useState<number>(0.65);
  const [pitch, setPitch] = useState<number>(0.42);
  const vecCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  // Tab 2: Argand Loci (P3.9)
  const [argandMode, setArgandMode] = useState<ArgandMode>("circle");
  const [cRe, setCRe] = useState<number>(2);
  const [cIm, setCIm] = useState<number>(1.5);
  const [cRad, setCRad] = useState<number>(2);
  const [z2Re, setZ2Re] = useState<number>(-2);
  const [z2Im, setZ2Im] = useState<number>(-1);
  const [rayDeg, setRayDeg] = useState<number>(45);
  const [shadeInside, setShadeInside] = useState<boolean>(true);

  // 3D Vector Lines classification & closest points
  const vecAnalysis = useMemo(() => {
    const n1 = norm(d1);
    const n2 = norm(d2);
    if (n1 < 1e-8 || n2 < 1e-8) {
      return {
        status: "Invalid (zero direction vector)",
        acuteDeg: 0,
        distance: 0,
        p1: a1,
        p2: a2,
        isPerp: false,
      };
    }
    const c = cross(d1, d2);
    const cNorm = norm(c);
    const cosTheta = Math.min(1, Math.abs(dot(d1, d2)) / (n1 * n2));
    const acuteDeg = (Math.acos(cosTheta) * 180) / Math.PI;
    const isPerp = Math.abs(dot(d1, d2)) < 1e-6;
    const diff = sub(a2, a1);

    if (cNorm < 1e-6) {
      const dist = norm(cross(diff, d1)) / n1;
      const status = dist < 1e-5 ? "Coincident (same line)" : "Parallel (distinct)";
      return { status, acuteDeg: 0, distance: dist, p1: a1, p2: a2, isPerp: false };
    }

    // Closest points between two non-parallel lines via 2x2 normal equations
    const w0 = sub(a1, a2);
    const A = dot(d1, d1);
    const B = dot(d1, d2);
    const C = dot(d2, d2);
    const D = dot(d1, w0);
    const E = dot(d2, w0);
    const denom = A * C - B * B;
    const lam = (B * E - C * D) / denom;
    const mu = (A * E - B * D) / denom;
    const p1 = add(a1, scale(d1, lam));
    const p2 = add(a2, scale(d2, mu));
    const distance = norm(sub(p1, p2));
    const status =
      distance < 1e-4
        ? isPerp
          ? "Intersecting & Perpendicular"
          : "Intersecting"
        : isPerp
          ? "Skew (directions perpendicular)"
          : "Skew";
    return { status, acuteDeg, distance, p1, p2, isPerp, lam, mu };
  }, [a1, d1, a2, d2]);

  // Draw 3D vector canvas
  useEffect(() => {
    if (tab !== "vectors") return;
    const canvas = vecCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 620;
    const H = 330;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2 + 10;
    const s = 30;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const proj = (v: Vec3): [number, number] => {
      const rx = v[0] * cosY - v[2] * sinY;
      const rz = v[0] * sinY + v[2] * cosY;
      const ry = v[1] * cosP - rz * sinP;
      const depth = v[1] * sinP + rz * cosP;
      const k = 1 / (1 + depth * 0.04);
      return [cx + rx * s * k, cy - ry * s * k];
    };

    // Subtle ground grid (y = 0)
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1;
    for (let g = -5; g <= 5; g++) {
      const [x1, y1] = proj([g, 0, -5]);
      const [x2, y2] = proj([g, 0, 5]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const [z1, w1] = proj([-5, 0, g]);
      const [z2, w2] = proj([5, 0, g]);
      ctx.beginPath();
      ctx.moveTo(z1, w1);
      ctx.lineTo(z2, w2);
      ctx.stroke();
    }

    // Coordinate axes
    const axes: [Vec3, string, string][] = [
      [[5.2, 0, 0], "x", "#f87171"],
      [[0, 5.2, 0], "y", "#4ade80"],
      [[0, 0, 5.2], "z", "#60a5fa"],
    ];
    const [ox, oy] = proj([0, 0, 0]);
    for (const [end, label, col] of axes) {
      const [ex, ey] = proj(end);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = "bold 12px system-ui";
      ctx.fillText(label, ex + 5, ey + 4);
    }

    const drawLine3D = (a: Vec3, d: Vec3, col: string, label: string) => {
      if (norm(d) < 1e-8) return;
      const u = scale(d, 1 / norm(d));
      const pStart = add(a, scale(u, -6.5));
      const pEnd = add(a, scale(u, 6.5));
      const [x0, y0] = proj(pStart);
      const [x1, y1] = proj(pEnd);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      const [ax, ay] = proj(a);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "11.5px system-ui";
      ctx.fillText(label, x1 + 4, y1);
    };

    drawLine3D(a1, d1, "#38bdf8", "L₁");
    drawLine3D(a2, d2, "#fb923c", "L₂");

    // Draw shortest connector or intersection marker
    const [p1x, p1y] = proj(vecAnalysis.p1);
    const [p2x, p2y] = proj(vecAnalysis.p2);
    if (vecAnalysis.distance < 1e-4 && vecAnalysis.status.startsWith("Intersecting")) {
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(p1x, p1y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.font = "11px system-ui";
      ctx.fillText(
        `Intersection (${vecAnalysis.p1.map((v) => v.toFixed(1)).join(", ")})`,
        p1x + 9,
        p1y - 8
      );
    } else if (vecAnalysis.status.startsWith("Skew")) {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(p1x, p1y, 4, 0, Math.PI * 2);
      ctx.arc(p2x, p2y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px system-ui";
    ctx.fillText("Drag to orbit 3D view · L₁ (blue) · L₂ (orange) · Yellow = intersection / shortest distance", 12, H - 12);
  }, [tab, a1, d1, a2, d2, yaw, pitch, vecAnalysis]);

  const updateVec = (setter: React.Dispatch<React.SetStateAction<Vec3>>, idx: number, val: number) => {
    setter((prev) => {
      const next: Vec3 = [...prev] as Vec3;
      next[idx] = val;
      return next;
    });
  };

  // Argand geometry metrics
  const argandCalc = useMemo(() => {
    const distOrigin = Math.hypot(cRe, cIm);
    const minMod = Math.max(0, distOrigin - cRad);
    const maxMod = distOrigin + cRad;
    const rad = (rayDeg * Math.PI) / 180;
    const rayRadStr =
      rayDeg === 0 ? "0" : rayDeg === 45 ? "\\frac{\\pi}{4}" : rayDeg === 90 ? "\\frac{\\pi}{2}" : rayDeg === 135 ? "\\frac{3\\pi}{4}" : rayDeg === -45 ? "-\\frac{\\pi}{4}" : `${rad.toFixed(2)}\\text{ rad}`;
    return { distOrigin, minMod, maxMod, rad, rayRadStr };
  }, [cRe, cIm, cRad, rayDeg]);

  // Argand SVG helper
  const argandSvg = useMemo(() => {
    const W = 500;
    const H = 340;
    const cx = W / 2;
    const cy = H / 2;
    const sc = 30; // 30px per unit
    const mapX = (re: number) => cx + re * sc;
    const mapY = (im: number) => cy - im * sc;

    // Perpendicular bisector between z1=(cRe,cIm) and z2=(z2Re,z2Im)
    const mx = (cRe + z2Re) / 2;
    const my = (cIm + z2Im) / 2;
    const dx = z2Re - cRe;
    const dy = z2Im - cIm;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    const b1 = [mx - px * 14, my - py * 14];
    const b2 = [mx + px * 14, my + py * 14];
    // Half-plane polygon closer to z1
    const nx = -dx / len;
    const ny = -dy / len;
    const halfPoly = [
      b1,
      b2,
      [b2[0] + nx * 18, b2[1] + ny * 18],
      [b1[0] + nx * 18, b1[1] + ny * 18],
    ]
      .map(([x, y]) => `${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`)
      .join(" ");

    const rRad = (rayDeg * Math.PI) / 180;
    const rayEnd: [number, number] = [cRe + 14 * Math.cos(rRad), cIm + 14 * Math.sin(rRad)];

    return { W, H, cx, cy, sc, mapX, mapY, mx, my, b1, b2, halfPoly, rayEnd };
  }, [cRe, cIm, z2Re, z2Im, rayDeg]);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-900">
              <Compass size={13} aria-hidden="true" /> Cambridge 9709 Paper 3 · Pure 3 Geometry
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-slate-900">
              3D Vector Lines (P3.7) &amp; Complex Argand Loci (P3.9)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setYaw(0.65);
              setPitch(0.42);
              setA1(VECTOR_PRESETS.intersect.a1);
              setD1(VECTOR_PRESETS.intersect.d1);
              setA2(VECTOR_PRESETS.intersect.a2);
              setD2(VECTOR_PRESETS.intersect.d2);
              setCRe(2);
              setCIm(1.5);
              setCRad(2);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("vectors")}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              tab === "vectors" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            3D Vector Lines (r = a + λd)
          </button>
          <button
            type="button"
            onClick={() => setTab("argand")}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              tab === "argand" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            Argand Diagram &amp; Complex Loci
          </button>
        </div>

        {tab === "vectors" ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(290px,1fr)]">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <canvas
                ref={vecCanvasRef}
                className="w-full cursor-grab rounded-lg border border-slate-700 active:cursor-grabbing"
                style={{ aspectRatio: "62 / 33" }}
                onPointerDown={(e) => {
                  dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (!dragRef.current.active) return;
                  const dx = e.clientX - dragRef.current.x;
                  const dy = e.clientY - dragRef.current.y;
                  dragRef.current = { active: true, x: e.clientX, y: e.clientY };
                  setYaw((v) => v + dx * 0.01);
                  setPitch((v) => Math.max(-1.2, Math.min(1.2, v + dy * 0.01)));
                }}
                onPointerUp={() => { dragRef.current.active = false; }}
              />

              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">Relationship</div>
                  <div className="text-sm font-bold text-violet-800">{vecAnalysis.status}</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">Acute Angle θ</div>
                  <div className="text-lg font-bold text-slate-900">{vecAnalysis.acuteDeg.toFixed(1)}°</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">Shortest Distance</div>
                  <div className="text-lg font-bold text-sky-700">{vecAnalysis.distance.toFixed(3)}</div>
                </div>
              </div>

              <div className="rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-950 space-y-1">
                <div>
                  <MathDisplay
                    latex={`\\mathbf{r}_1 = \\begin{pmatrix}${a1[0]}\\\\${a1[1]}\\\\${a1[2]}\\end{pmatrix} + \\lambda\\begin{pmatrix}${d1[0]}\\\\${d1[1]}\\\\${d1[2]}\\end{pmatrix}, \\quad \\mathbf{r}_2 = \\begin{pmatrix}${a2[0]}\\\\${a2[1]}\\\\${a2[2]}\\end{pmatrix} + \\mu\\begin{pmatrix}${d2[0]}\\\\${d2[1]}\\\\${d2[2]}\\end{pmatrix}`}
                  />
                </div>
                <div>
                  <MathDisplay
                    latex={`\\mathbf{d}_1\\cdot\\mathbf{d}_2 = ${dot(d1, d2).toFixed(1)}, \\quad \\cos\\theta = \\frac{|\\mathbf{d}_1\\cdot\\mathbf{d}_2|}{|\\mathbf{d}_1|\\,|\\mathbf{d}_2|} \\implies \\theta = ${vecAnalysis.acuteDeg.toFixed(1)}^\\circ`}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(VECTOR_PRESETS).map(([k, pr]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => { setA1(pr.a1); setD1(pr.d1); setA2(pr.a2); setD2(pr.d2); }}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50"
                  >
                    {pr.label}
                  </button>
                ))}
              </div>

              {(
                [
                  ["Line 1 base a₁ (blue)", a1, setA1],
                  ["Line 1 direction d₁", d1, setD1],
                  ["Line 2 base a₂ (orange)", a2, setA2],
                  ["Line 2 direction d₂", d2, setD2],
                ] as const
              ).map(([title, vec, setter]) => (
                <div key={title} className="rounded-lg border border-slate-200 p-2.5">
                  <div className="text-xs font-semibold text-slate-700 mb-1.5">{title}</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(["x", "y", "z"] as const).map((axis, idx) => (
                      <label key={axis} className="text-[11px] text-slate-600">
                        {axis}: {vec[idx]}
                        <input
                          type="range"
                          min={-4}
                          max={4}
                          step={0.5}
                          value={vec[idx]}
                          onChange={(e) => updateVec(setter, idx, Number(e.target.value))}
                          className="w-full"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(290px,1fr)]">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <svg viewBox={`0 0 ${argandSvg.W} ${argandSvg.H}`} className="w-full rounded-lg border border-slate-200 bg-white" role="img" aria-label="Complex Argand diagram with loci">
                <defs>
                  <clipPath id="argand-clip">
                    <rect x="0" y="0" width={argandSvg.W} height={argandSvg.H} />
                  </clipPath>
                </defs>
                {/* Grid */}
                {Array.from({ length: 17 }, (_, i) => i - 8).map((g) => (
                  <g key={g}>
                    <line x1={argandSvg.mapX(g)} y1={0} x2={argandSvg.mapX(g)} y2={argandSvg.H} stroke="#f1f5f9" />
                    <line x1={0} y1={argandSvg.mapY(g)} x2={argandSvg.W} y2={argandSvg.mapY(g)} stroke="#f1f5f9" />
                  </g>
                ))}
                {/* Axes */}
                <line x1={0} y1={argandSvg.cy} x2={argandSvg.W} y2={argandSvg.cy} stroke="#334155" strokeWidth="1.4" />
                <line x1={argandSvg.cx} y1={0} x2={argandSvg.cx} y2={argandSvg.H} stroke="#334155" strokeWidth="1.4" />
                <text x={argandSvg.W - 22} y={argandSvg.cy - 6} fontSize="11.5" fontWeight="600" fill="#334155">Re</text>
                <text x={argandSvg.cx + 8} y={16} fontSize="11.5" fontWeight="600" fill="#334155">Im</text>

                <g clipPath="url(#argand-clip)">
                  {/* Circle locus */}
                  {(argandMode === "circle" || argandMode === "combined") && (
                    <>
                      <circle
                        cx={argandSvg.mapX(cRe)}
                        cy={argandSvg.mapY(cIm)}
                        r={cRad * argandSvg.sc}
                        fill={shadeInside ? "rgba(124, 58, 237, 0.16)" : "none"}
                        stroke="#7c3aed"
                        strokeWidth="2.4"
                      />
                      <circle cx={argandSvg.mapX(cRe)} cy={argandSvg.mapY(cIm)} r="4" fill="#7c3aed" />
                      <text x={argandSvg.mapX(cRe) + 8} y={argandSvg.mapY(cIm) - 6} fontSize="11" fontWeight="600" fill="#6d28d9">
                        z₀ ({cRe}, {cIm})
                      </text>
                    </>
                  )}

                  {/* Perpendicular bisector */}
                  {argandMode === "bisector" && (
                    <>
                      {shadeInside && <polygon points={argandSvg.halfPoly} fill="rgba(14, 165, 233, 0.15)" />}
                      <line
                        x1={argandSvg.mapX(cRe)}
                        y1={argandSvg.mapY(cIm)}
                        x2={argandSvg.mapX(z2Re)}
                        y2={argandSvg.mapY(z2Im)}
                        stroke="#94a3b8"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1={argandSvg.mapX(argandSvg.b1[0])}
                        y1={argandSvg.mapY(argandSvg.b1[1])}
                        x2={argandSvg.mapX(argandSvg.b2[0])}
                        y2={argandSvg.mapY(argandSvg.b2[1])}
                        stroke="#0284c7"
                        strokeWidth="2.5"
                      />
                      <circle cx={argandSvg.mapX(cRe)} cy={argandSvg.mapY(cIm)} r="4.5" fill="#0284c7" />
                      <circle cx={argandSvg.mapX(z2Re)} cy={argandSvg.mapY(z2Im)} r="4.5" fill="#ea580c" />
                      <text x={argandSvg.mapX(cRe) + 7} y={argandSvg.mapY(cIm) - 6} fontSize="11" fill="#0369a1">z₁</text>
                      <text x={argandSvg.mapX(z2Re) + 7} y={argandSvg.mapY(z2Im) - 6} fontSize="11" fill="#c2410c">z₂</text>
                    </>
                  )}

                  {/* Half-line ray */}
                  {(argandMode === "ray" || argandMode === "combined") && (
                    <>
                      <line
                        x1={argandSvg.mapX(cRe)}
                        y1={argandSvg.mapY(cIm)}
                        x2={argandSvg.mapX(cRe + 2.6)}
                        y2={argandSvg.mapY(cIm)}
                        stroke="#94a3b8"
                        strokeDasharray="4 3"
                      />
                      <line
                        x1={argandSvg.mapX(cRe)}
                        y1={argandSvg.mapY(cIm)}
                        x2={argandSvg.mapX(argandSvg.rayEnd[0])}
                        y2={argandSvg.mapY(argandSvg.rayEnd[1])}
                        stroke="#059669"
                        strokeWidth="2.6"
                      />
                      {/* Open circle at start of half-line (excluded in arg(z - z0) = θ) */}
                      <circle cx={argandSvg.mapX(cRe)} cy={argandSvg.mapY(cIm)} r="5" fill="#ffffff" stroke="#059669" strokeWidth="2.2" />
                    </>
                  )}
                </g>
              </svg>

              <div className="rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-950">
                <MathDisplay
                  latex={
                    argandMode === "circle"
                      ? `|z - (${cRe} ${cIm >= 0 ? "+" : "-"} ${Math.abs(cIm)}i)| ${shadeInside ? "\\le" : "="} ${cRad} \\implies |z|_{\\min} = ${argandCalc.minMod.toFixed(2)},\\; |z|_{\\max} = ${argandCalc.maxMod.toFixed(2)}`
                      : argandMode === "bisector"
                        ? `|z - (${cRe} ${cIm >= 0 ? "+" : "-"} ${Math.abs(cIm)}i)| ${shadeInside ? "\\le" : "="} |z - (${z2Re} ${z2Im >= 0 ? "+" : "-"} ${Math.abs(z2Im)}i)|`
                        : argandMode === "ray"
                          ? `\\arg\\!\\big(z - (${cRe} ${cIm >= 0 ? "+" : "-"} ${Math.abs(cIm)}i)\\big) = ${argandCalc.rayRadStr} \\quad (${rayDeg}^\\circ)`
                          : `|z - z_0| \\le ${cRad} \\;\\text{ and }\\; \\arg(z - z_0) = ${argandCalc.rayRadStr}`
                  }
                />
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "circle", label: "Circle |z − z₀| = r" },
                    { id: "bisector", label: "Bisector |z−z₁|=|z−z₂|" },
                    { id: "ray", label: "Half-Line arg(z−z₀)=θ" },
                    { id: "combined", label: "Circle + Half-Line" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setArgandMode(m.id)}
                    className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
                      argandMode === m.id ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Re(z₀) = {cRe}
                <input type="range" min={-4} max={4} step={0.5} value={cRe} onChange={(e) => setCRe(Number(e.target.value))} className="mt-1 w-full" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Im(z₀) = {cIm}
                <input type="range" min={-3.5} max={3.5} step={0.5} value={cIm} onChange={(e) => setCIm(Number(e.target.value))} className="mt-1 w-full" />
              </label>

              {(argandMode === "circle" || argandMode === "combined") && (
                <label className="block text-xs font-semibold text-slate-700">
                  Radius r = {cRad}
                  <input type="range" min={0.5} max={4} step={0.25} value={cRad} onChange={(e) => setCRad(Number(e.target.value))} className="mt-1 w-full" />
                </label>
              )}

              {argandMode === "bisector" && (
                <>
                  <label className="block text-xs font-semibold text-slate-700">
                    Re(z₂) = {z2Re}
                    <input type="range" min={-4} max={4} step={0.5} value={z2Re} onChange={(e) => setZ2Re(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Im(z₂) = {z2Im}
                    <input type="range" min={-3.5} max={3.5} step={0.5} value={z2Im} onChange={(e) => setZ2Im(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                </>
              )}

              {(argandMode === "ray" || argandMode === "combined") && (
                <label className="block text-xs font-semibold text-slate-700">
                  Angle θ = {rayDeg}° ({argandCalc.rad.toFixed(2)} rad)
                  <input type="range" min={-135} max={180} step={15} value={rayDeg} onChange={(e) => setRayDeg(Number(e.target.value))} className="mt-1 w-full" />
                </label>
              )}

              {(argandMode === "circle" || argandMode === "bisector") && (
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input type="checkbox" checked={shadeInside} onChange={(e) => setShadeInside(e.target.checked)} />
                  Shade inequality region (≤)
                </label>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
