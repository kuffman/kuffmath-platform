import { useMemo, useState } from "react";
import { RotateCcw, CheckCircle2, Target, BarChart3 } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";

type StatsTab = "normal" | "discrete" | "data" | "combinatorics";
type TailMode = "left" | "right" | "between" | "inverse";
type DiscreteModel = "binomial" | "geometric";

// Abramowitz & Stegun 7.1.26 error function approximation (max error < 1.5e-7)
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-a * a);
  return sign * y;
}

function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function normalPdf(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

// Acklam / bisection inverse standard normal (accurate to 1e-6 for p in (0.0001, 0.9999))
function inverseNormalZ(p: number): number {
  const clamped = Math.max(0.0001, Math.min(0.9999, p));
  let lo = -4.5;
  let hi = 4.5;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (normalCdf(mid) < clamped) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function nCr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  const k = Math.min(r, n - r);
  let res = 1;
  for (let i = 1; i <= k; i++) {
    res = (res * (n - k + i)) / i;
  }
  return res;
}

function nPr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  let res = 1;
  for (let i = 0; i < r; i++) res *= n - i;
  return res;
}

function binomialPmf(n: number, p: number, r: number): number {
  if (r < 0 || r > n) return 0;
  // Use log-gamma style log sum for larger n to avoid overflow
  let logC = 0;
  const k = Math.min(r, n - r);
  for (let i = 1; i <= k; i++) logC += Math.log(n - k + i) - Math.log(i);
  if (p <= 0) return r === 0 ? 1 : 0;
  if (p >= 1) return r === n ? 1 : 0;
  return Math.exp(logC + r * Math.log(p) + (n - r) * Math.log(1 - p));
}

const DATA_PRESETS: Record<string, { label: string; values: string; note: string }> = {
  exam: {
    label: "9709 Mock Marks",
    values: "42, 48, 51, 55, 58, 60, 62, 64, 65, 67, 70, 72, 74, 78, 84, 88",
    note: "Nearly symmetric exam scores with moderate spread.",
  },
  skewed: {
    label: "Right-Skewed Reaction Times (ms)",
    values: "180, 195, 200, 205, 210, 218, 225, 240, 260, 290, 340, 410",
    note: "Positive skew: Mean > Median because of the upper tail.",
  },
  outlier: {
    label: "Dataset with Tukey Outlier",
    values: "12, 14, 15, 16, 17, 17, 18, 19, 20, 21, 22, 45",
    note: "Value 45 exceeds Q3 + 1.5 × IQR and is flagged as a cross.",
  },
  bimodal: {
    label: "Two-Class Score Split",
    values: "30, 32, 35, 36, 38, 40, 72, 75, 76, 78, 80, 82",
    note: "High standard deviation and IQR caused by two separate clusters.",
  },
};

export function StatisticsLab() {
  const [tab, setTab] = useState<StatsTab>("normal");

  // Tab 1: Normal Distribution state
  const [mu, setMu] = useState<number>(50);
  const [sigma, setSigma] = useState<number>(10);
  const [tailMode, setTailMode] = useState<TailMode>("between");
  const [boundA, setBoundA] = useState<number>(40);
  const [boundB, setBoundB] = useState<number>(65);
  const [targetProb, setTargetProb] = useState<number>(0.95);
  const [showEmpirical, setShowEmpirical] = useState<boolean>(true);

  // Tab 2: Binomial & Geometric state
  const [discModel, setDiscModel] = useState<DiscreteModel>("binomial");
  const [binN, setBinN] = useState<number>(20);
  const [binP, setBinP] = useState<number>(0.4);
  const [hlLow, setHlLow] = useState<number>(6);
  const [hlHigh, setHlHigh] = useState<number>(11);
  const [showNormalApprox, setShowNormalApprox] = useState<boolean>(true);
  const [geoP, setGeoP] = useState<number>(0.3);
  const [geoR, setGeoR] = useState<number>(4);

  // Tab 3: Data Explorer state
  const [rawData, setRawData] = useState<string>(DATA_PRESETS.outlier.values);

  // Tab 4: Combinatorics & Bayes Tree state
  const [combN, setCombN] = useState<number>(8);
  const [combR, setCombR] = useState<number>(3);
  const [pA, setPA] = useState<number>(0.35);
  const [pBGivenA, setPBGivenA] = useState<number>(0.8);
  const [pBGivenNotA, setPBGivenNotA] = useState<number>(0.25);

  // Challenges state
  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  // Normal computations
  const normalCalc = useMemo(() => {
    const low = Math.min(boundA, boundB);
    const high = Math.max(boundA, boundB);
    const zA = (boundA - mu) / sigma;
    const zLow = (low - mu) / sigma;
    const zHigh = (high - mu) / sigma;
    let prob = 0;
    let invX = mu;
    let invZ = 0;
    if (tailMode === "left") prob = normalCdf(zA);
    else if (tailMode === "right") prob = 1 - normalCdf(zA);
    else if (tailMode === "between") prob = Math.max(0, normalCdf(zHigh) - normalCdf(zLow));
    else {
      invZ = inverseNormalZ(targetProb);
      invX = mu + invZ * sigma;
      prob = targetProb;
    }
    return { low, high, zA, zLow, zHigh, prob, invX, invZ };
  }, [mu, sigma, tailMode, boundA, boundB, targetProb]);

  // Binomial / Geometric computations
  const discCalc = useMemo(() => {
    if (discModel === "binomial") {
      const bars = Array.from({ length: binN + 1 }, (_, r) => ({
        r,
        p: binomialPmf(binN, binP, r),
      }));
      const lo = Math.max(0, Math.min(hlLow, hlHigh));
      const hi = Math.min(binN, Math.max(hlLow, hlHigh));
      const exactSum = bars.filter((b) => b.r >= lo && b.r <= hi).reduce((s, b) => s + b.p, 0);
      const mean = binN * binP;
      const variance = binN * binP * (1 - binP);
      const sd = Math.sqrt(variance);
      const approxValid = mean > 5 && binN * (1 - binP) > 5;
      const approxCont =
        sd > 0
          ? normalCdf((hi + 0.5 - mean) / sd) - normalCdf((lo - 0.5 - mean) / sd)
          : exactSum;
      return { bars, lo, hi, exactSum, mean, variance, sd, approxValid, approxCont };
    } else {
      const maxR = Math.min(18, Math.max(10, Math.ceil(4 / Math.max(0.1, geoP))));
      const bars = Array.from({ length: maxR }, (_, idx) => {
        const r = idx + 1;
        return { r, p: Math.pow(1 - geoP, r - 1) * geoP };
      });
      const exactAtR = Math.pow(1 - geoP, geoR - 1) * geoP;
      const probLeq = 1 - Math.pow(1 - geoP, geoR);
      const probGt = Math.pow(1 - geoP, geoR);
      const mean = 1 / geoP;
      const variance = (1 - geoP) / (geoP * geoP);
      return { bars, exactAtR, probLeq, probGt, mean, variance, sd: Math.sqrt(variance) };
    }
  }, [discModel, binN, binP, hlLow, hlHigh, geoP, geoR]);

  // Data explorer computations
  const dataCalc = useMemo(() => {
    const nums = rawData
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((v) => Number.isFinite(v))
      .sort((a, b) => a - b);
    const n = nums.length;
    if (n === 0) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    const sumSq = nums.reduce((a, b) => a + b * b, 0);
    const mean = sum / n;
    const popVar = Math.max(0, sumSq / n - mean * mean);
    const sampleVar = n > 1 ? nums.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) : 0;
    const quantile = (q: number) => {
      const pos = (n - 1) * q;
      const base = Math.floor(pos);
      const rest = pos - base;
      return nums[base + 1] !== undefined ? nums[base] + rest * (nums[base + 1] - nums[base]) : nums[base];
    };
    const q1 = quantile(0.25);
    const median = quantile(0.5);
    const q3 = quantile(0.75);
    const iqr = q3 - q1;
    const loFence = q1 - 1.5 * iqr;
    const hiFence = q3 + 1.5 * iqr;
    const outliers = nums.filter((x) => x < loFence || x > hiFence);
    const inliers = nums.filter((x) => x >= loFence && x <= hiFence);
    const whiskerLo = inliers.length ? inliers[0] : nums[0];
    const whiskerHi = inliers.length ? inliers[inliers.length - 1] : nums[n - 1];
    const min = nums[0];
    const max = nums[n - 1];
    const binCount = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(n))));
    const span = Math.max(1e-6, max - min);
    const binWidth = span / binCount;
    const bins = Array.from({ length: binCount }, (_, i) => {
      const start = min + i * binWidth;
      const end = i === binCount - 1 ? max + 1e-9 : min + (i + 1) * binWidth;
      const count = nums.filter((v) => v >= start && v < end).length;
      return { start, end: min + (i + 1) * binWidth, count };
    });
    const skew =
      Math.abs(mean - median) < 0.08 * Math.sqrt(popVar || 1)
        ? "Approximately symmetric"
        : mean > median
          ? "Positively skewed (right tail)"
          : "Negatively skewed (left tail)";
    return {
      nums,
      n,
      sum,
      sumSq,
      mean,
      popVar,
      popSd: Math.sqrt(popVar),
      sampleSd: Math.sqrt(sampleVar),
      min,
      max,
      q1,
      median,
      q3,
      iqr,
      loFence,
      hiFence,
      outliers,
      whiskerLo,
      whiskerHi,
      bins,
      skew,
    };
  }, [rawData]);

  // Bayes & Combinatorics
  const bayesCalc = useMemo(() => {
    const pNotA = 1 - pA;
    const pAB = pA * pBGivenA;
    const pANotB = pA * (1 - pBGivenA);
    const pNotAB = pNotA * pBGivenNotA;
    const pNotANotB = pNotA * (1 - pBGivenNotA);
    const pB = pAB + pNotAB;
    const pAGivenB = pB > 0 ? pAB / pB : 0;
    return { pNotA, pAB, pANotB, pNotAB, pNotANotB, pB, pAGivenB };
  }, [pA, pBGivenA, pBGivenNotA]);

  const challenges = [
    {
      title: "Challenge 1: Find the 95th Percentile z-Score",
      tab: "normal" as StatsTab,
      goalLatex: "\\text{Use Inverse Normal with } \\mu=0, \\sigma=1, p=0.95 \\implies z \\approx 1.645",
      solved: tab === "normal" && tailMode === "inverse" && Math.abs(mu) < 0.5 && Math.abs(sigma - 1) < 0.1 && Math.abs(targetProb - 0.95) < 0.005,
      hint: "In Normal tab, switch to Inverse Normal, set μ = 0, σ = 1, and target area p = 0.95.",
    },
    {
      title: "Challenge 2: Verify Normal Approximation to Binomial",
      tab: "discrete" as StatsTab,
      goalLatex: "\\text{Choose } n, p \\text{ so } np > 5 \\text{ and } nq > 5 \\text{ with } |P_{\\text{exact}} - P_{\\text{normal}}| < 0.01",
      solved:
        tab === "discrete" &&
        discModel === "binomial" &&
        showNormalApprox &&
        discCalc.approxValid === true &&
        Math.abs((discCalc.exactSum ?? 0) - (discCalc.approxCont ?? 1)) < 0.01,
      hint: "In Binomial tab, keep Normal Overlay on, pick n ≥ 20 and p ≈ 0.5 so np > 5 and nq > 5.",
    },
    {
      title: "Challenge 3: Flag a Tukey Outlier",
      tab: "data" as StatsTab,
      goalLatex: "\\text{Load or enter data with at least 1 outlier beyond } Q_3 + 1.5\\,\\mathrm{IQR}",
      solved: tab === "data" && (dataCalc?.outliers.length ?? 0) >= 1,
      hint: "Open Data Explorer and click 'Dataset with Tukey Outlier' or append a large value like 95.",
    },
  ];
  const activeChallenge = challenges[challengeIdx];

  // Normal SVG helper
  const normalSvg = useMemo(() => {
    const W = 640;
    const H = 260;
    const padL = 44;
    const padR = 24;
    const padT = 24;
    const padB = 46;
    const xMin = mu - 3.6 * sigma;
    const xMax = mu + 3.6 * sigma;
    const maxY = normalPdf(mu, mu, sigma);
    const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * (W - padL - padR);
    const mapY = (y: number) => H - padB - (y / (maxY * 1.15)) * (H - padT - padB);
    const baseY = mapY(0);

    const pts: string[] = [];
    const N = 160;
    for (let i = 0; i <= N; i++) {
      const x = xMin + (xMax - xMin) * (i / N);
      pts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, mu, sigma)).toFixed(1)}`);
    }

    let shadeLo = xMin;
    let shadeHi = xMax;
    if (tailMode === "left") shadeHi = Math.max(xMin, Math.min(xMax, boundA));
    else if (tailMode === "right") shadeLo = Math.max(xMin, Math.min(xMax, boundA));
    else if (tailMode === "between") {
      shadeLo = Math.max(xMin, Math.min(xMax, normalCalc.low));
      shadeHi = Math.max(xMin, Math.min(xMax, normalCalc.high));
    } else {
      shadeHi = Math.max(xMin, Math.min(xMax, normalCalc.invX));
    }

    const shadePts: string[] = [`${mapX(shadeLo).toFixed(1)},${baseY.toFixed(1)}`];
    for (let i = 0; i <= 80; i++) {
      const x = shadeLo + (shadeHi - shadeLo) * (i / 80);
      shadePts.push(`${mapX(x).toFixed(1)},${mapY(normalPdf(x, mu, sigma)).toFixed(1)}`);
    }
    shadePts.push(`${mapX(shadeHi).toFixed(1)},${baseY.toFixed(1)}`);

    const ticks = [-3, -2, -1, 0, 1, 2, 3].map((k) => ({
      k,
      x: mu + k * sigma,
      px: mapX(mu + k * sigma),
    }));

    return { W, H, padL, padR, padT, baseY, pts: pts.join(" "), shadePts: shadePts.join(" "), ticks, mapX };
  }, [mu, sigma, tailMode, boundA, normalCalc]);

  const resetCurrentTab = () => {
    if (tab === "normal") {
      setMu(50);
      setSigma(10);
      setTailMode("between");
      setBoundA(40);
      setBoundB(65);
      setTargetProb(0.95);
    } else if (tab === "discrete") {
      setBinN(20);
      setBinP(0.4);
      setHlLow(6);
      setHlHigh(11);
      setGeoP(0.3);
      setGeoR(4);
    } else if (tab === "data") {
      setRawData(DATA_PRESETS.outlier.values);
    } else {
      setCombN(8);
      setCombR(3);
      setPA(0.35);
      setPBGivenA(0.8);
      setPBGivenNotA(0.25);
    }
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-900">
              <BarChart3 size={13} aria-hidden="true" /> Cambridge 9709 Paper 5 · Interactive Statistics Lab
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-slate-900">
              Probability &amp; Statistics 1 Visual Bench
            </h2>
            <p className="text-sm text-slate-600">
              Explore Normal curves, Binomial/Geometric PMFs with continuity correction, Box-and-Whisker outlier plots, and Bayes probability trees — 100% live &amp; offline.
            </p>
          </div>
          <button
            type="button"
            onClick={resetCurrentTab}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw size={14} aria-hidden="true" /> Reset Tab
          </button>
        </div>

        {/* Sub-tab bar */}
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Statistics Lab Modules">
          {(
            [
              { id: "normal", label: "Normal & Inverse N(μ, σ²)" },
              { id: "discrete", label: "Binomial & Geometric" },
              { id: "data", label: "Data, Boxplot & Outliers" },
              { id: "combinatorics", label: "nPr / nCr & Bayes Tree" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: NORMAL DISTRIBUTION */}
        {tab === "normal" && (
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <svg
                viewBox={`0 0 ${normalSvg.W} ${normalSvg.H}`}
                className="w-full rounded-lg bg-white border border-slate-200"
                role="img"
                aria-label="Normal distribution curve with shaded probability"
              >
                {showEmpirical &&
                  [-2, -1, 1, 2].map((k) => {
                    const px = normalSvg.mapX(mu + k * sigma);
                    return (
                      <line
                        key={k}
                        x1={px}
                        y1={normalSvg.padT}
                        x2={px}
                        y2={normalSvg.baseY}
                        stroke="#cbd5e1"
                        strokeDasharray="4 4"
                      />
                    );
                  })}
                <line
                  x1={normalSvg.mapX(mu)}
                  y1={normalSvg.padT}
                  x2={normalSvg.mapX(mu)}
                  y2={normalSvg.baseY}
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                />
                <polygon points={normalSvg.shadePts} fill="rgba(14, 165, 233, 0.28)" />
                <polyline fill="none" stroke="#0284c7" strokeWidth="2.8" points={normalSvg.pts} />
                <line
                  x1={normalSvg.padL}
                  y1={normalSvg.baseY}
                  x2={normalSvg.W - normalSvg.padR}
                  y2={normalSvg.baseY}
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                {normalSvg.ticks.map((tk) => (
                  <g key={tk.k}>
                    <line x1={tk.px} y1={normalSvg.baseY} x2={tk.px} y2={normalSvg.baseY + 5} stroke="#334155" />
                    <text x={tk.px} y={normalSvg.baseY + 19} textAnchor="middle" fontSize="11" fill="#334155">
                      {Number(tk.x.toFixed(1))}
                    </text>
                    <text x={tk.px} y={normalSvg.baseY + 34} textAnchor="middle" fontSize="10" fill="#64748b">
                      {tk.k === 0 ? "z=0" : `z=${tk.k > 0 ? "+" : ""}${tk.k}`}
                    </text>
                  </g>
                ))}
                <text x={normalSvg.W - 28} y={24} textAnchor="end" fontSize="12" fontWeight="600" fill="#0369a1">
                  Shaded Area = {normalCalc.prob.toFixed(4)} ({(normalCalc.prob * 100).toFixed(2)}%)
                </text>
              </svg>

              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">Probability</div>
                  <div className="text-lg font-bold text-sky-700">{normalCalc.prob.toFixed(4)}</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">
                    {tailMode === "between" ? "Standardised z-interval" : "Standardised z-score"}
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {tailMode === "between"
                      ? `[${normalCalc.zLow.toFixed(2)}, ${normalCalc.zHigh.toFixed(2)}]`
                      : tailMode === "inverse"
                        ? `z = ${normalCalc.invZ.toFixed(3)}`
                        : `z = ${normalCalc.zA.toFixed(3)}`}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">
                    {tailMode === "inverse" ? "Critical Value x" : "Empirical 68–95–99.7%"}
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {tailMode === "inverse"
                      ? `x = ${normalCalc.invX.toFixed(3)}`
                      : `[${(mu - sigma).toFixed(1)}, ${(mu + sigma).toFixed(1)}]`}
                  </div>
                </div>
              </div>
              <div className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-950">
                <MathDisplay
                  latex={
                    tailMode === "left"
                      ? `P(X < ${boundA.toFixed(1)}) = \\Phi\\!\\left(\\frac{${boundA.toFixed(1)} - ${mu}}{${sigma}}\\right) = \\Phi(${normalCalc.zA.toFixed(2)}) = ${normalCalc.prob.toFixed(4)}`
                      : tailMode === "right"
                        ? `P(X > ${boundA.toFixed(1)}) = 1 - \\Phi(${normalCalc.zA.toFixed(2)}) = ${normalCalc.prob.toFixed(4)}`
                        : tailMode === "between"
                          ? `P(${normalCalc.low.toFixed(1)} < X < ${normalCalc.high.toFixed(1)}) = \\Phi(${normalCalc.zHigh.toFixed(2)}) - \\Phi(${normalCalc.zLow.toFixed(2)}) = ${normalCalc.prob.toFixed(4)}`
                          : `P(X < x) = ${targetProb.toFixed(3)} \\implies z = ${normalCalc.invZ.toFixed(3)},\\; x = ${mu} + (${normalCalc.invZ.toFixed(3)})(${sigma}) = ${normalCalc.invX.toFixed(2)}`
                  }
                />
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "left", label: "P(X < a)" },
                    { id: "right", label: "P(X > a)" },
                    { id: "between", label: "P(a < X < b)" },
                    { id: "inverse", label: "Inverse Normal" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTailMode(m.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                      tailMode === m.id ? "bg-sky-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Mean μ = {mu}
                <input type="range" min={-20} max={100} step={1} value={mu} onChange={(e) => setMu(Number(e.target.value))} className="mt-1 w-full" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Standard Deviation σ = {sigma}
                <input type="range" min={1} max={25} step={0.5} value={sigma} onChange={(e) => setSigma(Number(e.target.value))} className="mt-1 w-full" />
              </label>

              {tailMode !== "inverse" ? (
                <>
                  <label className="block text-xs font-semibold text-slate-700">
                    Bound a = {boundA.toFixed(1)}
                    <input
                      type="range"
                      min={mu - 3.5 * sigma}
                      max={mu + 3.5 * sigma}
                      step={0.5}
                      value={boundA}
                      onChange={(e) => setBoundA(Number(e.target.value))}
                      className="mt-1 w-full"
                    />
                  </label>
                  {tailMode === "between" && (
                    <label className="block text-xs font-semibold text-slate-700">
                      Bound b = {boundB.toFixed(1)}
                      <input
                        type="range"
                        min={mu - 3.5 * sigma}
                        max={mu + 3.5 * sigma}
                        step={0.5}
                        value={boundB}
                        onChange={(e) => setBoundB(Number(e.target.value))}
                        className="mt-1 w-full"
                      />
                    </label>
                  )}
                </>
              ) : (
                <label className="block text-xs font-semibold text-slate-700">
                  Target cumulative probability p = {targetProb.toFixed(3)}
                  <input
                    type="range"
                    min={0.01}
                    max={0.995}
                    step={0.005}
                    value={targetProb}
                    onChange={(e) => setTargetProb(Number(e.target.value))}
                    className="mt-1 w-full"
                  />
                </label>
              )}

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={showEmpirical} onChange={(e) => setShowEmpirical(e.target.checked)} />
                Show ±1σ, ±2σ dashed guidelines
              </label>

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => { setMu(0); setSigma(1); setBoundA(-1.96); setBoundB(1.96); }}
                  className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  Standard Z ~ N(0,1)
                </button>
                <button
                  type="button"
                  onClick={() => { setMu(100); setSigma(15); setBoundA(85); setBoundB(115); }}
                  className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  IQ Scale N(100, 15²)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BINOMIAL & GEOMETRIC */}
        {tab === "discrete" && (
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              {(() => {
                const W = 640;
                const H = 260;
                const padL = 46;
                const padR = 20;
                const padT = 26;
                const padB = 42;
                const bars = discCalc.bars;
                const maxP = Math.max(0.05, ...bars.map((b) => b.p)) * 1.15;
                const innerW = W - padL - padR;
                const innerH = H - padT - padB;
                const stepW = innerW / bars.length;
                const barW = Math.max(4, stepW * 0.72);
                const mapY = (p: number) => H - padB - (p / maxP) * innerH;

                // Optional smooth Normal curve overlay for Binomial
                let normPath = "";
                if (discModel === "binomial" && showNormalApprox && discCalc.sd > 0) {
                  const pts: string[] = [];
                  for (let i = 0; i <= 120; i++) {
                    const xVal = -0.5 + (binN + 1) * (i / 120);
                    const px = padL + ((xVal + 0.5) / bars.length) * innerW;
                    const py = mapY(normalPdf(xVal, discCalc.mean, discCalc.sd));
                    pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
                  }
                  normPath = pts.join(" ");
                }

                return (
                  <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-slate-200 bg-white" role="img" aria-label="Discrete probability distribution chart">
                    <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#334155" strokeWidth="1.3" />
                    <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#334155" strokeWidth="1.3" />
                    {bars.map((b, idx) => {
                      const cx = padL + (idx + 0.5) * stepW;
                      const yTop = mapY(b.p);
                      const highlighted =
                        discModel === "binomial"
                          ? b.r >= (discCalc.lo ?? 0) && b.r <= (discCalc.hi ?? 0)
                          : b.r === geoR;
                      const showLabel = bars.length <= 22 || idx % 2 === 0;
                      return (
                        <g key={b.r}>
                          <rect
                            x={cx - barW / 2}
                            y={yTop}
                            width={barW}
                            height={Math.max(1, H - padB - yTop)}
                            rx="2"
                            fill={highlighted ? "#0284c7" : "#cbd5e1"}
                          />
                          {showLabel && (
                            <text x={cx} y={H - padB + 16} textAnchor="middle" fontSize="10" fill="#475569">
                              {b.r}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    {normPath && <polyline fill="none" stroke="#ea580c" strokeWidth="2.4" points={normPath} />}
                    <text x={padL + 6} y={18} fontSize="11.5" fontWeight="600" fill="#0f172a">
                      {discModel === "binomial"
                        ? `X ~ B(${binN}, ${binP.toFixed(2)}) · Highlighted P(${discCalc.lo} ≤ X ≤ ${discCalc.hi}) = ${(discCalc.exactSum ?? 0).toFixed(4)}`
                        : `X ~ Geo(${geoP.toFixed(2)}) · P(X = ${geoR}) = ${(discCalc.exactAtR ?? 0).toFixed(4)}`}
                    </text>
                  </svg>
                );
              })()}

              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">Mean E(X)</div>
                  <div className="text-lg font-bold text-slate-900">{discCalc.mean.toFixed(3)}</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">Variance Var(X) / σ</div>
                  <div className="text-base font-bold text-slate-900">
                    {discCalc.variance.toFixed(3)} <span className="text-xs font-normal text-slate-500">(σ={discCalc.sd.toFixed(2)})</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">
                    {discModel === "binomial" ? "Normal Approx (±0.5 CC)" : "Tail P(X > r) = qʳ"}
                  </div>
                  <div className="text-base font-bold text-orange-700">
                    {discModel === "binomial"
                      ? `${(discCalc.approxCont ?? 0).toFixed(4)}`
                      : `${(discCalc.probGt ?? 0).toFixed(4)}`}
                  </div>
                </div>
              </div>

              {discModel === "binomial" && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    discCalc.approxValid
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  <strong>Cambridge 9709 Suitability Check:</strong> np = {(binN * binP).toFixed(1)}, nq ={" "}
                  {(binN * (1 - binP)).toFixed(1)} →{" "}
                  {discCalc.approxValid
                    ? "Both > 5: Normal approximation with ±0.5 continuity correction is valid!"
                    : "Need both np > 5 and nq > 5 before using Normal approximation."}
                </div>
              )}
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDiscModel("binomial")}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                    discModel === "binomial" ? "bg-sky-700 text-white" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  Binomial B(n, p)
                </button>
                <button
                  type="button"
                  onClick={() => setDiscModel("geometric")}
                  className={`flex-1 rounded-lg py-2 text-xs font-semibold ${
                    discModel === "geometric" ? "bg-sky-700 text-white" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  Geometric Geo(p)
                </button>
              </div>

              {discModel === "binomial" ? (
                <>
                  <label className="block text-xs font-semibold text-slate-700">
                    Trials n = {binN}
                    <input
                      type="range"
                      min={4}
                      max={40}
                      step={1}
                      value={binN}
                      onChange={(e) => {
                        const nv = Number(e.target.value);
                        setBinN(nv);
                        setHlHigh((h) => Math.min(h, nv));
                        setHlLow((l) => Math.min(l, nv));
                      }}
                      className="mt-1 w-full"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Success probability p = {binP.toFixed(2)}
                    <input type="range" min={0.05} max={0.95} step={0.05} value={binP} onChange={(e) => setBinP(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Lower highlight r₁ = {hlLow}
                    <input type="range" min={0} max={binN} step={1} value={hlLow} onChange={(e) => setHlLow(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Upper highlight r₂ = {hlHigh}
                    <input type="range" min={0} max={binN} step={1} value={hlHigh} onChange={(e) => setHlHigh(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input type="checkbox" checked={showNormalApprox} onChange={(e) => setShowNormalApprox(e.target.checked)} />
                    Overlay Normal N(np, npq) curve (orange)
                  </label>
                </>
              ) : (
                <>
                  <label className="block text-xs font-semibold text-slate-700">
                    Success probability p = {geoP.toFixed(2)}
                    <input type="range" min={0.1} max={0.9} step={0.05} value={geoP} onChange={(e) => setGeoP(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    Trial of first success r = {geoR}
                    <input type="range" min={1} max={12} step={1} value={geoR} onChange={(e) => setGeoR(Number(e.target.value))} className="mt-1 w-full" />
                  </label>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1.5">
                    <div><MathDisplay latex={`P(X = ${geoR}) = (1-p)^{${geoR - 1}}p = ${(discCalc.exactAtR ?? 0).toFixed(4)}`} /></div>
                    <div><MathDisplay latex={`P(X \\le ${geoR}) = 1 - q^{${geoR}} = ${(discCalc.probLeq ?? 0).toFixed(4)}`} /></div>
                    <div><MathDisplay latex={`P(X > ${geoR}) = q^{${geoR}} = ${(discCalc.probGt ?? 0).toFixed(4)}`} /></div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DATA EXPLORER & BOXPLOT */}
        {tab === "data" && (
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              {dataCalc ? (
                <>
                  {(() => {
                    const W = 640;
                    const H = 250;
                    const padL = 44;
                    const padR = 26;
                    const span = Math.max(1e-6, dataCalc.max - dataCalc.min);
                    const mapX = (v: number) => padL + ((v - dataCalc.min) / span) * (W - padL - padR);
                    const maxCount = Math.max(1, ...dataCalc.bins.map((b) => b.count));
                    const histTop = 104;
                    const histBot = 212;
                    return (
                      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-slate-200 bg-white" role="img" aria-label="Box-and-whisker plot and histogram">
                        {/* Box-and-whisker panel (top) */}
                        <text x={padL} y={18} fontSize="11.5" fontWeight="600" fill="#0f172a">
                          Box-and-Whisker Plot (Tukey 1.5 × IQR Outlier Rule)
                        </text>
                        <line x1={mapX(dataCalc.whiskerLo)} y1={52} x2={mapX(dataCalc.q1)} y2={52} stroke="#0f172a" strokeWidth="2" />
                        <line x1={mapX(dataCalc.q3)} y1={52} x2={mapX(dataCalc.whiskerHi)} y2={52} stroke="#0f172a" strokeWidth="2" />
                        <line x1={mapX(dataCalc.whiskerLo)} y1={40} x2={mapX(dataCalc.whiskerLo)} y2={64} stroke="#0f172a" strokeWidth="2" />
                        <line x1={mapX(dataCalc.whiskerHi)} y1={40} x2={mapX(dataCalc.whiskerHi)} y2={64} stroke="#0f172a" strokeWidth="2" />
                        <rect
                          x={mapX(dataCalc.q1)}
                          y={34}
                          width={Math.max(2, mapX(dataCalc.q3) - mapX(dataCalc.q1))}
                          height={36}
                          fill="rgba(14, 165, 233, 0.25)"
                          stroke="#0284c7"
                          strokeWidth="2"
                        />
                        <line x1={mapX(dataCalc.median)} y1={34} x2={mapX(dataCalc.median)} y2={70} stroke="#0369a1" strokeWidth="3" />
                        {/* Mean diamond */}
                        <circle cx={mapX(dataCalc.mean)} cy={52} r="4.5" fill="#ea580c" />
                        {/* Outliers */}
                        {dataCalc.outliers.map((o, idx) => {
                          const ox = mapX(o);
                          return (
                            <g key={idx}>
                              <line x1={ox - 5} y1={47} x2={ox + 5} y2={57} stroke="#dc2626" strokeWidth="2.2" />
                              <line x1={ox - 5} y1={57} x2={ox + 5} y2={47} stroke="#dc2626" strokeWidth="2.2" />
                            </g>
                          );
                        })}
                        <text x={W - 24} y={18} textAnchor="end" fontSize="10.5" fill="#64748b">
                          Orange dot = Mean · Red × = Outlier ({dataCalc.outliers.length})
                        </text>

                        {/* Histogram (bottom) */}
                        <text x={padL} y={96} fontSize="11.5" fontWeight="600" fill="#0f172a">
                          Frequency Distribution
                        </text>
                        {dataCalc.bins.map((b, i) => {
                          const x1 = mapX(b.start);
                          const x2 = mapX(Math.min(dataCalc.max, b.end));
                          const h = (b.count / maxCount) * (histBot - histTop);
                          return (
                            <rect
                              key={i}
                              x={x1 + 1}
                              y={histBot - h}
                              width={Math.max(2, x2 - x1 - 2)}
                              height={Math.max(1, h)}
                              fill="#94a3b8"
                              opacity="0.7"
                            />
                          );
                        })}
                        <line x1={padL} y1={histBot} x2={W - padR} y2={histBot} stroke="#334155" strokeWidth="1.4" />
                        {[dataCalc.min, dataCalc.q1, dataCalc.median, dataCalc.q3, dataCalc.max].map((v, i) => (
                          <text key={i} x={mapX(v)} y={histBot + 16 + (i % 2) * 12} textAnchor="middle" fontSize="10" fill="#334155">
                            {Number(v.toFixed(1))}
                          </text>
                        ))}
                      </svg>
                    );
                  })()}

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[11px] text-slate-500">Mean x̄ (n={dataCalc.n})</div>
                      <div className="font-bold text-slate-900">{dataCalc.mean.toFixed(2)}</div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[11px] text-slate-500">Std Dev σ</div>
                      <div className="font-bold text-slate-900">{dataCalc.popSd.toFixed(2)}</div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[11px] text-slate-500">Median / IQR</div>
                      <div className="font-bold text-slate-900">
                        {dataCalc.median.toFixed(1)} / {dataCalc.iqr.toFixed(1)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[11px] text-slate-500">Skewness</div>
                      <div className="text-xs font-bold text-sky-800">{dataCalc.skew}</div>
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
                    <strong>Coded summary:</strong> Σx = {dataCalc.sum.toFixed(1)} · Σx² = {dataCalc.sumSq.toFixed(1)} ·
                    Fences: [{dataCalc.loFence.toFixed(1)}, {dataCalc.hiFence.toFixed(1)}] · Outliers:{" "}
                    {dataCalc.outliers.length ? dataCalc.outliers.join(", ") : "None"}
                  </div>
                </>
              ) : (
                <p className="text-sm text-rose-700">Enter at least two comma-separated numbers.</p>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <label className="block text-xs font-semibold text-slate-700">
                Dataset (comma or space separated)
                <textarea
                  rows={4}
                  value={rawData}
                  onChange={(e) => setRawData(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 p-2 font-mono text-xs"
                />
              </label>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-600">Load Cambridge Presets</p>
                {Object.entries(DATA_PRESETS).map(([key, p]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRawData(p.values)}
                    className="block w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:bg-sky-50"
                  >
                    <span className="font-semibold text-slate-900">{p.label}</span>
                    <span className="block text-[11px] text-slate-500">{p.note}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: COMBINATORICS & BAYES TREE */}
        {tab === "combinatorics" && (
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-sm font-bold text-slate-900">Permutations vs Combinations (9709 §5.3)</h3>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  Total items n = {combN}
                  <input
                    type="range"
                    min={1}
                    max={14}
                    value={combN}
                    onChange={(e) => {
                      const nv = Number(e.target.value);
                      setCombN(nv);
                      setCombR((r) => Math.min(r, nv));
                    }}
                    className="mt-1 w-full"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Selected r = {combR}
                  <input type="range" min={0} max={combN} value={combR} onChange={(e) => setCombR(Number(e.target.value))} className="mt-1 w-full" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-sky-200 bg-white p-3">
                  <div className="text-xs font-semibold text-sky-800">Order matters: ⁿPᵣ</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{nPr(combN, combR).toLocaleString()}</div>
                  <div className="mt-1 text-xs text-slate-600">
                    <MathDisplay latex={`^{${combN}}P_{${combR}} = \\frac{${combN}!}{${combN - combR}!}`} />
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-white p-3">
                  <div className="text-xs font-semibold text-emerald-800">Order ignored: ⁿCᵣ</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{nCr(combN, combR).toLocaleString()}</div>
                  <div className="mt-1 text-xs text-slate-600">
                    <MathDisplay latex={`\\binom{${combN}}{${combR}} = \\frac{${combN}!}{${combR}!\\,${combN - combR}!}`} />
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600">
                Notice that <MathDisplay latex={`^{n}P_r = r! \\times \\binom{n}{r}`} />: every unordered group of {combR} items can be arranged in {combR}! = {nPr(combR, combR).toLocaleString()} distinct orders.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h3 className="text-sm font-bold text-slate-900">Conditional Probability Tree &amp; Bayes’ Theorem</h3>
              <svg viewBox="0 0 460 190" className="w-full rounded-lg border border-slate-200 bg-white" role="img" aria-label="Two-stage probability tree diagram">
                <line x1="36" y1="95" x2="165" y2="48" stroke="#0284c7" strokeWidth="2.2" />
                <line x1="36" y1="95" x2="165" y2="142" stroke="#64748b" strokeWidth="2.2" />
                <line x1="165" y1="48" x2="315" y2="26" stroke="#059669" strokeWidth="2.2" />
                <line x1="165" y1="48" x2="315" y2="70" stroke="#94a3b8" strokeWidth="1.8" />
                <line x1="165" y1="142" x2="315" y2="120" stroke="#059669" strokeWidth="2.2" />
                <line x1="165" y1="142" x2="315" y2="164" stroke="#94a3b8" strokeWidth="1.8" />
                <circle cx="36" cy="95" r="4.5" fill="#0f172a" />
                <text x="95" y="62" fontSize="11" fill="#0369a1" fontWeight="600">A ({pA.toFixed(2)})</text>
                <text x="95" y="138" fontSize="11" fill="#475569" fontWeight="600">A′ ({bayesCalc.pNotA.toFixed(2)})</text>
                <text x="240" y="30" fontSize="10.5" fill="#047857">B|A = {pBGivenA.toFixed(2)}</text>
                <text x="240" y="68" fontSize="10.5" fill="#64748b">B′|A = {(1 - pBGivenA).toFixed(2)}</text>
                <text x="240" y="124" fontSize="10.5" fill="#047857">B|A′ = {pBGivenNotA.toFixed(2)}</text>
                <text x="240" y="162" fontSize="10.5" fill="#64748b">B′|A′ = {(1 - pBGivenNotA).toFixed(2)}</text>
                <text x="325" y="30" fontSize="10.5" fontWeight="600" fill="#047857">P(A∩B) = {bayesCalc.pAB.toFixed(3)}</text>
                <text x="325" y="74" fontSize="10.5" fill="#64748b">P(A∩B′) = {bayesCalc.pANotB.toFixed(3)}</text>
                <text x="325" y="124" fontSize="10.5" fontWeight="600" fill="#047857">P(A′∩B) = {bayesCalc.pNotAB.toFixed(3)}</text>
                <text x="325" y="168" fontSize="10.5" fill="#64748b">P(A′∩B′) = {bayesCalc.pNotANotB.toFixed(3)}</text>
              </svg>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] font-semibold text-slate-700">
                  P(A)={pA.toFixed(2)}
                  <input type="range" min={0.05} max={0.95} step={0.05} value={pA} onChange={(e) => setPA(Number(e.target.value))} className="w-full" />
                </label>
                <label className="text-[11px] font-semibold text-slate-700">
                  P(B|A)={pBGivenA.toFixed(2)}
                  <input type="range" min={0.05} max={0.95} step={0.05} value={pBGivenA} onChange={(e) => setPBGivenA(Number(e.target.value))} className="w-full" />
                </label>
                <label className="text-[11px] font-semibold text-slate-700">
                  P(B|A′)={pBGivenNotA.toFixed(2)}
                  <input type="range" min={0.05} max={0.95} step={0.05} value={pBGivenNotA} onChange={(e) => setPBGivenNotA(Number(e.target.value))} className="w-full" />
                </label>
              </div>
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
                <MathDisplay
                  latex={`P(B) = ${bayesCalc.pB.toFixed(4)}, \\quad P(A\\mid B) = \\frac{P(A\\cap B)}{P(B)} = \\frac{${bayesCalc.pAB.toFixed(3)}}{${bayesCalc.pB.toFixed(3)}} = ${bayesCalc.pAGivenB.toFixed(4)}`}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explore & Discover Challenges */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Target size={16} className="text-sky-700" aria-hidden="true" /> Explore &amp; Discover Challenges
          </h3>
          <div className="flex gap-1.5">
            {challenges.map((c, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setChallengeIdx(idx);
                  setTab(c.tab);
                  setShowHint(false);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  challengeIdx === idx ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                #{idx + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-900">{activeChallenge.title}</div>
            <div className="text-xs text-slate-700">
              <MathDisplay latex={activeChallenge.goalLatex} />
            </div>
            {showHint && <p className="text-xs text-sky-800">Hint: {activeChallenge.hint}</p>}
          </div>
          <div className="flex items-center gap-2">
            {activeChallenge.solved ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle2 size={14} /> Solved!
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                {showHint ? "Hide Hint" : "Show Hint"}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
