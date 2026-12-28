import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Layers } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";

type IntTab = "area" | "volume";
type ApproxRule = "trapezium" | "midpoint" | "left" | "right";
type CurveId = "parabola" | "sine" | "cubic" | "exp" | "sqrt";

interface IntCurve {
  id: CurveId;
  label: string;
  latex: string;
  f: (x: number) => number;
  F: (x: number) => number; // antiderivative of f(x)
  V_x: (x: number) => number; // antiderivative of f(x)^2 (without pi)
  defaultA: number;
  defaultB: number;
  xMin: number;
  xMax: number;
}

const CURVES: Record<CurveId, IntCurve> = {
  parabola: {
    id: "parabola",
    label: "y = 0.25x² + 0.5",
    latex: "y = 0.25x^2 + 0.5",
    f: (x) => 0.25 * x * x + 0.5,
    F: (x) => (x * x * x) / 12 + 0.5 * x,
    V_x: (x) => (x ** 5) / 80 + (x ** 3) / 12 + 0.25 * x,
    defaultA: 0,
    defaultB: 3,
    xMin: -3,
    xMax: 4,
  },
  sqrt: {
    id: "sqrt",
    label: "y = √(x + 1)",
    latex: "y = \\sqrt{x + 1}",
    f: (x) => Math.sqrt(Math.max(0, x + 1)),
    F: (x) => (2 / 3) * Math.pow(Math.max(0, x + 1), 1.5),
    V_x: (x) => 0.5 * x * x + x,
    defaultA: 0,
    defaultB: 3,
    xMin: -0.9,
    xMax: 4.5,
  },
  sine: {
    id: "sine",
    label: "y = 1.5 sin(x)",
    latex: "y = 1.5\\sin(x)",
    f: (x) => 1.5 * Math.sin(x),
    F: (x) => -1.5 * Math.cos(x),
    V_x: (x) => 2.25 * (0.5 * x - 0.25 * Math.sin(2 * x)),
    defaultA: 0,
    defaultB: 3.14,
    xMin: -1,
    xMax: 6.3,
  },
  cubic: {
    id: "cubic",
    label: "y = 0.25x³ − x",
    latex: "y = 0.25x^3 - x",
    f: (x) => 0.25 * x * x * x - x,
    F: (x) => (x ** 4) / 16 - 0.5 * x * x,
    V_x: (x) => (x ** 7) / 112 - (x ** 5) / 10 + (x ** 3) / 3,
    defaultA: -2,
    defaultB: 2.5,
    xMin: -2.8,
    xMax: 3.2,
  },
  exp: {
    id: "exp",
    label: "y = e^(0.4x)",
    latex: "y = e^{0.4x}",
    f: (x) => Math.exp(0.4 * x),
    F: (x) => Math.exp(0.4 * x) / 0.4,
    V_x: (x) => Math.exp(0.8 * x) / 0.8,
    defaultA: 0,
    defaultB: 2.5,
    xMin: -2,
    xMax: 3.2,
  },
};

export function IntegrationLab() {
  const [tab, setTab] = useState<IntTab>("area");
  const [curveId, setCurveId] = useState<CurveId>("parabola");
  const [a, setA] = useState<number>(0);
  const [b, setB] = useState<number>(3);
  const [strips, setStrips] = useState<number>(8);
  const [rule, setRule] = useState<ApproxRule>("trapezium");

  // 3D Volume of revolution camera & slice animation state
  const [yaw, setYaw] = useState<number>(0.55);
  const [pitch, setPitch] = useState<number>(0.32);
  const [slicePos, setSlicePos] = useState<number>(0.55);
  const [playing, setPlaying] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const curve = CURVES[curveId];
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);

  const selectCurve = (id: CurveId) => {
    setCurveId(id);
    setA(CURVES[id].defaultA);
    setB(CURVES[id].defaultB);
  };

  // Definite integral + numerical approximation calculations
  const areaCalc = useMemo(() => {
    const exactSigned = curve.F(hi) - curve.F(lo);
    const h = (hi - lo) / strips;
    let approx = 0;
    const stripPolys: { x0: number; x1: number; y0: number; y1: number; positive: boolean }[] = [];
    for (let i = 0; i < strips; i++) {
      const x0 = lo + i * h;
      const x1 = x0 + h;
      const f0 = curve.f(x0);
      const f1 = curve.f(x1);
      const fm = curve.f((x0 + x1) / 2);
      if (rule === "trapezium") {
        approx += 0.5 * (f0 + f1) * h;
        stripPolys.push({ x0, x1, y0: f0, y1: f1, positive: f0 + f1 >= 0 });
      } else if (rule === "midpoint") {
        approx += fm * h;
        stripPolys.push({ x0, x1, y0: fm, y1: fm, positive: fm >= 0 });
      } else if (rule === "left") {
        approx += f0 * h;
        stripPolys.push({ x0, x1, y0: f0, y1: f0, positive: f0 >= 0 });
      } else {
        approx += f1 * h;
        stripPolys.push({ x0, x1, y0: f1, y1: f1, positive: f1 >= 0 });
      }
    }
    const volPiCoeff = curve.V_x(hi) - curve.V_x(lo);
    const volExact = Math.PI * volPiCoeff;
    let volDiscApprox = 0;
    for (let i = 0; i < strips; i++) {
      const xm = lo + (i + 0.5) * h;
      volDiscApprox += Math.PI * curve.f(xm) ** 2 * h;
    }
    const errPct =
      Math.abs(exactSigned) > 1e-6 ? (Math.abs(approx - exactSigned) / Math.abs(exactSigned)) * 100 : 0;
    return { exactSigned, approx, errPct, stripPolys, volPiCoeff, volExact, volDiscApprox, h };
  }, [curve, lo, hi, strips, rule]);

  // Animate slice sweep in 3D Volume tab
  useEffect(() => {
    if (!playing || tab !== "volume") return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setSlicePos((prev) => (prev + dt * 0.28) % 1);
      setYaw((prev) => prev + dt * 0.22);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, tab]);

  // Render 3D Volume of Revolution on perspective Canvas2D (no WebGL context limits!)
  useEffect(() => {
    if (tab !== "volume") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 620;
    const H = 310;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    // Subtle background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0f172a");
    bg.addColorStop(1, "#1e293b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2 + 6;
    const xMid = (lo + hi) / 2;
    const maxR = Math.max(
      1.2,
      ...Array.from({ length: 30 }, (_, i) => Math.abs(curve.f(lo + ((hi - lo) * i) / 29)))
    );
    const scale = Math.min(185 / Math.max(1.8, hi - lo), 96 / maxR);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const project = (x3: number, y3: number, z3: number): [number, number, number] => {
      const rx = (x3 - xMid) * cosY - z3 * sinY;
      const rz = (x3 - xMid) * sinY + z3 * cosY;
      const ry = y3 * cosP - rz * sinP;
      const depth = y3 * sinP + rz * cosP;
      const persp = 1 / (1 + depth * 0.08);
      return [cx + rx * scale * persp, cy - ry * scale * persp, depth];
    };

    // Draw x-axis (axis of revolution)
    const [ax0, ay0] = project(lo - 0.8, 0, 0);
    const [ax1, ay1] = project(hi + 0.9, 0, 0);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.7)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(ax0, ay0);
    ctx.lineTo(ax1, ay1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px system-ui";
    ctx.fillText("x-axis (revolution)", ax1 + 6, ay1 + 4);

    // Draw wireframe hoops along [lo, hi]
    const ringCount = Math.max(8, Math.min(28, strips + 4));
    const segs = 36;
    for (let i = 0; i <= ringCount; i++) {
      const x = lo + ((hi - lo) * i) / ringCount;
      const rad = Math.abs(curve.f(x));
      ctx.beginPath();
      for (let s = 0; s <= segs; s++) {
        const th = (2 * Math.PI * s) / segs;
        const [px, py] = project(x, rad * Math.cos(th), rad * Math.sin(th));
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = i === 0 || i === ringCount ? "rgba(56, 189, 248, 0.9)" : "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = i === 0 || i === ringCount ? 1.8 : 1;
      ctx.stroke();
    }

    // Draw longitudinal meridian lines
    for (let m = 0; m < 8; m++) {
      const th = (2 * Math.PI * m) / 8;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = lo + ((hi - lo) * i) / 40;
        const rad = Math.abs(curve.f(x));
        const [px, py] = project(x, rad * Math.cos(th), rad * Math.sin(th));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = m === 0 ? "#f8fafc" : "rgba(125, 211, 252, 0.25)";
      ctx.lineWidth = m === 0 ? 2.2 : 1;
      ctx.stroke();
    }

    // Highlight active cross-sectional disc at x = lo + slicePos*(hi-lo)
    const xSlice = lo + slicePos * (hi - lo);
    const rSlice = Math.abs(curve.f(xSlice));
    ctx.beginPath();
    for (let s = 0; s <= segs; s++) {
      const th = (2 * Math.PI * s) / segs;
      const [px, py] = project(xSlice, rSlice * Math.cos(th), rSlice * Math.sin(th));
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.fillStyle = "rgba(251, 146, 60, 0.42)";
    ctx.fill();
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Radius line on active disc
    const [cpx, cpy] = project(xSlice, 0, 0);
    const [tpx, tpy] = project(xSlice, rSlice, 0);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cpx, cpy);
    ctx.lineTo(tpx, tpy);
    ctx.stroke();

    // HUD text
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "12px system-ui";
    ctx.fillText(`Active disc: x = ${xSlice.toFixed(2)}, r = |y| = ${rSlice.toFixed(2)}, Area = πr² = ${(Math.PI * rSlice * rSlice).toFixed(2)}`, 14, 22);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px system-ui";
    ctx.fillText("Drag to orbit 3D solid around x-axis", 14, H - 12);
  }, [tab, curve, lo, hi, strips, yaw, pitch, slicePos]);

  // 2D Area SVG coordinates
  const svg2D = useMemo(() => {
    const W = 640;
    const H = 290;
    const padL = 48;
    const padR = 24;
    const padT = 24;
    const padB = 38;
    const xMin = Math.min(curve.xMin, lo - 0.5);
    const xMax = Math.max(curve.xMax, hi + 0.5);
    const samples = Array.from({ length: 141 }, (_, i) => {
      const x = xMin + ((xMax - xMin) * i) / 140;
      return [x, curve.f(x)] as const;
    });
    const ys = samples.map((s) => s[1]);
    const yMin = Math.min(-0.6, ...ys) - 0.3;
    const yMax = Math.max(1.2, ...ys) + 0.4;
    const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * (W - padL - padR);
    const mapY = (y: number) => H - padB - ((y - yMin) / (yMax - yMin)) * (H - padT - padB);
    const curvePts = samples.map(([x, y]) => `${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`).join(" ");
    return { W, H, padL, padR, padT, padB, xMin, xMax, yMin, yMax, mapX, mapY, curvePts };
  }, [curve, lo, hi]);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-900">
              <Layers size={13} aria-hidden="true" /> Cambridge 9709 P1 &amp; P3 · Integration Studio
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-slate-900">
              Definite Integrals, Trapezium Rule &amp; 3D Volumes of Revolution
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setA(curve.defaultA);
              setB(curve.defaultB);
              setStrips(8);
              setYaw(0.55);
              setPitch(0.32);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("area")}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              tab === "area" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            2D Area &amp; Trapezium Rule
          </button>
          <button
            type="button"
            onClick={() => setTab("volume")}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              tab === "volume" ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            3D Volume of Revolution (π ∫ y² dx)
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            {tab === "area" ? (
              <svg viewBox={`0 0 ${svg2D.W} ${svg2D.H}`} className="w-full rounded-lg border border-slate-200 bg-white" role="img" aria-label="Definite integral strips and curve">
                {/* Axes */}
                <line x1={svg2D.padL} y1={svg2D.mapY(0)} x2={svg2D.W - svg2D.padR} y2={svg2D.mapY(0)} stroke="#475569" strokeWidth="1.4" />
                {svg2D.xMin <= 0 && svg2D.xMax >= 0 && (
                  <line x1={svg2D.mapX(0)} y1={svg2D.padT} x2={svg2D.mapX(0)} y2={svg2D.H - svg2D.padB} stroke="#475569" strokeWidth="1.4" />
                )}
                {/* Strips */}
                {areaCalc.stripPolys.map((sp, i) => {
                  const yZero = svg2D.mapY(0);
                  const pts = `${svg2D.mapX(sp.x0)},${yZero} ${svg2D.mapX(sp.x0)},${svg2D.mapY(sp.y0)} ${svg2D.mapX(sp.x1)},${svg2D.mapY(sp.y1)} ${svg2D.mapX(sp.x1)},${yZero}`;
                  return (
                    <polygon
                      key={i}
                      points={pts}
                      fill={sp.positive ? "rgba(16, 185, 129, 0.28)" : "rgba(244, 63, 94, 0.28)"}
                      stroke={sp.positive ? "#059669" : "#e11d48"}
                      strokeWidth="1.2"
                    />
                  );
                })}
                {/* Curve */}
                <polyline fill="none" stroke="#0f172a" strokeWidth="2.6" points={svg2D.curvePts} />
                {/* Limit markers */}
                <line x1={svg2D.mapX(lo)} y1={svg2D.padT} x2={svg2D.mapX(lo)} y2={svg2D.H - svg2D.padB} stroke="#0284c7" strokeDasharray="4 3" strokeWidth="1.5" />
                <line x1={svg2D.mapX(hi)} y1={svg2D.padT} x2={svg2D.mapX(hi)} y2={svg2D.H - svg2D.padB} stroke="#0284c7" strokeDasharray="4 3" strokeWidth="1.5" />
                <text x={svg2D.mapX(lo)} y={svg2D.H - 12} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0369a1">a={lo.toFixed(2)}</text>
                <text x={svg2D.mapX(hi)} y={svg2D.H - 12} textAnchor="middle" fontSize="11" fontWeight="600" fill="#0369a1">b={hi.toFixed(2)}</text>
              </svg>
            ) : (
              <div className="space-y-2">
                <canvas
                  ref={canvasRef}
                  className="w-full cursor-grab rounded-lg border border-slate-700 active:cursor-grabbing"
                  style={{ aspectRatio: "2 / 1" }}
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
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {playing ? <Pause size={14} /> : <Play size={14} />}
                    {playing ? "Pause Sweep" : "Animate Disc Sweep"}
                  </button>
                  <label className="flex-1 text-xs font-semibold text-slate-700">
                    Inspect disc position x = {(lo + slicePos * (hi - lo)).toFixed(2)}
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={slicePos}
                      onChange={(e) => { setPlaying(false); setSlicePos(Number(e.target.value)); }}
                      className="mt-1 w-full"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-3">
              {tab === "area" ? (
                <>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="text-xs text-slate-500">Exact Signed Integral</div>
                    <div className="text-lg font-bold text-slate-900">{areaCalc.exactSigned.toFixed(4)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="text-xs text-slate-500">{rule[0].toUpperCase() + rule.slice(1)} Approx (n={strips})</div>
                    <div className="text-lg font-bold text-emerald-700">{areaCalc.approx.toFixed(4)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="text-xs text-slate-500">Percentage Error</div>
                    <div className="text-lg font-bold text-sky-700">{areaCalc.errPct.toFixed(2)}%</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="text-xs text-slate-500">Exact Volume (in π)</div>
                    <div className="text-lg font-bold text-indigo-700">{areaCalc.volPiCoeff.toFixed(3)}π</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="text-xs text-slate-500">Exact Volume (decimal)</div>
                    <div className="text-lg font-bold text-slate-900">{areaCalc.volExact.toFixed(3)} u³</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-3">
                    <div className="text-xs text-slate-500">Disc Sum ({strips} discs)</div>
                    <div className="text-lg font-bold text-orange-700">{areaCalc.volDiscApprox.toFixed(3)} u³</div>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-950">
              <MathDisplay
                latex={
                  tab === "area"
                    ? `\\int_{${lo.toFixed(2)}}^{${hi.toFixed(2)}} (${curve.latex.replace("y = ", "")})\\,dx = ${areaCalc.exactSigned.toFixed(4)} \\quad (h = ${areaCalc.h.toFixed(3)})`
                    : `V = \\pi \\int_{${lo.toFixed(2)}}^{${hi.toFixed(2)}} y^2\\,dx = ${areaCalc.volPiCoeff.toFixed(3)}\\pi \\approx ${areaCalc.volExact.toFixed(3)}`
                }
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-1.5">Curve y = f(x)</p>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.values(CURVES).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectCurve(c.id)}
                    className={`rounded-lg border px-2 py-1.5 text-left text-xs font-medium ${
                      curveId === c.id ? "border-indigo-700 bg-indigo-50 text-indigo-950" : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              Lower limit a = {a.toFixed(2)}
              <input type="range" min={curve.xMin} max={curve.xMax} step={0.1} value={a} onChange={(e) => setA(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Upper limit b = {b.toFixed(2)}
              <input type="range" min={curve.xMin} max={curve.xMax} step={0.1} value={b} onChange={(e) => setB(Number(e.target.value))} className="mt-1 w-full" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Strips / Discs n = {strips}
              <input type="range" min={2} max={32} step={1} value={strips} onChange={(e) => setStrips(Number(e.target.value))} className="mt-1 w-full" />
            </label>

            {tab === "area" && (
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">Numerical Rule</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "trapezium", label: "Trapezium (9709)" },
                      { id: "midpoint", label: "Midpoint" },
                      { id: "left", label: "Left Riemann" },
                      { id: "right", label: "Right Riemann" },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRule(r.id)}
                      className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
                        rule === r.id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
