import type {
  ComplexAnalyzeResponse,
  ConformalMapId,
  ContourPresetId,
  EigenItem,
  FourierPdeResponse,
  FourierWaveformId,
  GridCurve,
  HarmonicItem,
  MatrixAnalyzeResponse,
  MultivarAnalyzeResponse,
  MultivarSurfaceId,
  OdeAnalyzeResponse,
  OdePresetId,
  PdeModalItem,
  PdePresetId,
  PoleInfo,
  VectorFieldId,
} from "@/types/math";

export type Matrix3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
];

function fmtNum(v: number, digits = 3): string {
  if (!Number.isFinite(v)) return "0";
  const cleaned = Math.abs(v) < 1e-9 ? 0 : v;
  const s = cleaned.toFixed(digits);
  return s.replace(/\.0+$/, "").replace(/(\.\d*?[1-9])0+$/, "$1");
}

function roundTo(v: number, decimals = 5): number {
  const f = 10 ** decimals;
  const r = Math.round(v * f) / f;
  return Object.is(r, -0) ? 0 : r;
}

// ============================================================================
// 1. LINEAR ALGEBRA 3x3 (Instant numeric + RREF + Characteristic Poly + Eigen)
// ============================================================================

export function determinant3x3(m: Matrix3): number {
  const [a, b, c] = m[0];
  const [d, e, f] = m[1];
  const [g, h, i] = m[2];
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
}

function rref3x3(m: Matrix3): { rref: number[][]; rank: number } {
  const a = m.map((row) => [...row]);
  let lead = 0;
  const rows = 3;
  const cols = 3;
  for (let r = 0; r < rows && lead < cols; r++) {
    let i = r;
    while (i < rows && Math.abs(a[i][lead]) < 1e-9) {
      i++;
    }
    if (i === rows) {
      lead++;
      r--;
      continue;
    }
    if (i !== r) {
      [a[r], a[i]] = [a[i], a[r]];
    }
    const lv = a[r][lead];
    for (let j = 0; j < cols; j++) a[r][j] /= lv;
    for (let k = 0; k < rows; k++) {
      if (k !== r) {
        const factor = a[k][lead];
        for (let j = 0; j < cols; j++) {
          a[k][j] -= factor * a[r][j];
        }
      }
    }
    lead++;
  }
  let rank = 0;
  for (let r = 0; r < rows; r++) {
    let nonZero = false;
    for (let c = 0; c < cols; c++) {
      if (Math.abs(a[r][c]) < 1e-7) a[r][c] = 0;
      else nonZero = true;
    }
    if (nonZero) rank++;
  }
  return { rref: a, rank };
}

function matrixToLatex(rows: number[][]): string {
  const body = rows.map((r) => r.map((v) => fmtNum(v, 3)).join(" & ")).join(" \\\\ ");
  return `\\left[\\begin{matrix}${body}\\end{matrix}\\right]`;
}

function solveCubicRealRoots(b: number, c: number, d: number): {
  real: number[];
  complexPair: [number, number] | null;
} {
  // Solves x^3 + b*x^2 + c*x + d = 0
  const p = c - (b * b) / 3;
  const q = (2 * b * b * b) / 27 - (b * c) / 3 + d;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  const shift = -b / 3;

  if (disc > 1e-10) {
    const s = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + s);
    const v = Math.cbrt(-q / 2 - s);
    const r1 = u + v + shift;
    const re = -(u + v) / 2 + shift;
    const im = (Math.sqrt(3) * Math.abs(u - v)) / 2;
    return { real: [r1], complexPair: [re, im] };
  }

  if (Math.abs(p) < 1e-12 && Math.abs(q) < 1e-12) {
    return { real: [shift, shift, shift], complexPair: null };
  }

  if (Math.abs(disc) <= 1e-10) {
    const u = Math.cbrt(-q / 2);
    return { real: [2 * u + shift, -u + shift, -u + shift], complexPair: null };
  }

  const r = 2 * Math.sqrt(-p / 3);
  const cosArg = Math.max(-1, Math.min(1, (-q / 2) / Math.sqrt((-p * p * p) / 27)));
  const phi = Math.acos(cosArg);
  return {
    real: [
      r * Math.cos(phi / 3) + shift,
      r * Math.cos((phi + 2 * Math.PI) / 3) + shift,
      r * Math.cos((phi + 4 * Math.PI) / 3) + shift,
    ],
    complexPair: null,
  };
}

function nullspaceBasis3x3(m: Matrix3): [number, number, number][] {
  const { rref } = rref3x3(m);
  const pivotCols: number[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (Math.abs(rref[r][c] - 1) < 1e-5) {
        pivotCols.push(c);
        break;
      }
    }
  }
  const freeCols = [0, 1, 2].filter((c) => !pivotCols.includes(c));
  const basis: [number, number, number][] = [];
  for (const fc of freeCols) {
    const vec: [number, number, number] = [0, 0, 0];
    vec[fc] = 1;
    for (let r = 0; r < pivotCols.length; r++) {
      const pc = pivotCols[r];
      vec[pc] = -rref[r][fc];
    }
    const norm = Math.hypot(vec[0], vec[1], vec[2]);
    if (norm > 1e-9) {
      basis.push([roundTo(vec[0] / norm, 5), roundTo(vec[1] / norm, 5), roundTo(vec[2] / norm, 5)]);
    }
  }
  // Fallback cross-product null vector for near-singular matrices
  if (basis.length === 0) {
    const rows = m;
    let best: [number, number, number] = [0, 0, 0];
    let bestNorm = 0;
    const pairs: [number, number][] = [[0, 1], [0, 2], [1, 2]];
    for (const [i, j] of pairs) {
      const cx = rows[i][1] * rows[j][2] - rows[i][2] * rows[j][1];
      const cy = rows[i][2] * rows[j][0] - rows[i][0] * rows[j][2];
      const cz = rows[i][0] * rows[j][1] - rows[i][1] * rows[j][0];
      const n = Math.hypot(cx, cy, cz);
      if (n > bestNorm) {
        bestNorm = n;
        best = [cx / n, cy / n, cz / n];
      }
    }
    if (bestNorm > 1e-8) {
      basis.push([roundTo(best[0], 5), roundTo(best[1], 5), roundTo(best[2], 5)]);
    }
  }
  return basis;
}

function formatCharPolyLatex(tr: number, c2: number, det: number): string {
  const parts: string[] = ["\\lambda^{3}"];
  const addTerm = (coeff: number, sym: string) => {
    if (Math.abs(coeff) < 1e-7) return;
    const sign = coeff < 0 ? " - " : " + ";
    const mag = Math.abs(coeff);
    if (sym && Math.abs(mag - 1) < 1e-7) {
      parts.push(`${sign}${sym}`);
    } else {
      parts.push(`${sign}${fmtNum(mag, 3)}${sym}`);
    }
  };
  addTerm(-tr, "\\lambda^{2}");
  addTerm(c2, "\\lambda");
  addTerm(-det, "");
  return parts.join("");
}

export function computeMatrixLocal(m: Matrix3): MatrixAnalyzeResponse {
  const det = determinant3x3(m);
  const tr = m[0][0] + m[1][1] + m[2][2];
  const c2 =
    (m[0][0] * m[1][1] - m[0][1] * m[1][0]) +
    (m[0][0] * m[2][2] - m[0][2] * m[2][0]) +
    (m[1][1] * m[2][2] - m[1][2] * m[2][1]);
  const { rref, rank } = rref3x3(m);

  // Characteristic polynomial: lambda^3 - tr*lambda^2 + c2*lambda - det = 0
  const { real, complexPair } = solveCubicRealRoots(-tr, c2, -det);
  const groupedReal: { val: number; mult: number }[] = [];
  for (const r of real.sort((a, b) => b - a)) {
    const existing = groupedReal.find((g) => Math.abs(g.val - r) < 1e-3);
    if (existing) {
      existing.val = (existing.val * existing.mult + r) / (existing.mult + 1);
      existing.mult += 1;
    } else {
      groupedReal.push({ val: r, mult: 1 });
    }
  }

  const eigenvalues: EigenItem[] = [];
  for (const g of groupedReal) {
    const lam = Math.abs(g.val) < 1e-7 ? 0 : g.val;
    const shifted: Matrix3 = [
      [m[0][0] - lam, m[0][1], m[0][2]],
      [m[1][0], m[1][1] - lam, m[1][2]],
      [m[2][0], m[2][1], m[2][2] - lam],
    ];
    const basis = nullspaceBasis3x3(shifted);
    eigenvalues.push({
      value_latex: fmtNum(lam, 3),
      multiplicity: g.mult,
      is_real: true,
      value_float: roundTo(lam, 5),
      eigenvector_float: basis[0] ?? null,
    });
  }
  if (complexPair) {
    const [re, im] = complexPair;
    const reStr = Math.abs(re) < 1e-6 ? "" : fmtNum(re, 3);
    const imStr = `${fmtNum(im, 3)}i`;
    eigenvalues.push(
      {
        value_latex: reStr ? `${reStr} + ${imStr}` : imStr,
        multiplicity: 1,
        is_real: false,
        value_float: null,
        eigenvector_float: null,
      },
      {
        value_latex: reStr ? `${reStr} - ${imStr}` : `-${imStr}`,
        multiplicity: 1,
        is_real: false,
        value_float: null,
        eigenvector_float: null,
      }
    );
  }

  return {
    size: 3,
    matrix_latex: matrixToLatex(m),
    determinant_latex: fmtNum(det, 3),
    determinant_float: roundTo(det, 6),
    trace_latex: fmtNum(tr, 3),
    rank,
    is_invertible: Math.abs(det) > 1e-7,
    inverse_latex: null,
    rref_latex: matrixToLatex(rref),
    charpoly_latex: formatCharPolyLatex(tr, c2, det),
    eigenvalues,
  };
}

// ============================================================================
// 2. MULTIVARIABLE CALCULUS 3D (Exact partials, gradient, Hessian, tangent plane)
// ============================================================================

export function computeMultivarLocal(
  surfaceId: MultivarSurfaceId,
  x0: number,
  y0: number
): MultivarAnalyzeResponse {
  let f_latex = "";
  let fx_latex = "";
  let fy_latex = "";
  let hessian_latex = "";
  let z0 = 0;
  let gx = 0;
  let gy = 0;
  let fxx = 0;
  let fxy = 0;
  let fyy = 0;

  if (surfaceId === "paraboloid") {
    f_latex = "\\frac{1}{3}(x^2 + y^2) - 1";
    fx_latex = "\\frac{2}{3}x";
    fy_latex = "\\frac{2}{3}y";
    hessian_latex = "\\left[\\begin{matrix}\\frac{2}{3} & 0 \\\\ 0 & \\frac{2}{3}\\end{matrix}\\right]";
    z0 = (x0 * x0 + y0 * y0) / 3 - 1;
    gx = (2 * x0) / 3;
    gy = (2 * y0) / 3;
    fxx = 2 / 3;
    fxy = 0;
    fyy = 2 / 3;
  } else if (surfaceId === "saddle") {
    f_latex = "\\frac{1}{3}(x^2 - y^2)";
    fx_latex = "\\frac{2}{3}x";
    fy_latex = "-\\frac{2}{3}y";
    hessian_latex = "\\left[\\begin{matrix}\\frac{2}{3} & 0 \\\\ 0 & -\\frac{2}{3}\\end{matrix}\\right]";
    z0 = (x0 * x0 - y0 * y0) / 3;
    gx = (2 * x0) / 3;
    gy = (-2 * y0) / 3;
    fxx = 2 / 3;
    fxy = 0;
    fyy = -2 / 3;
  } else if (surfaceId === "gaussian") {
    f_latex = "2e^{-(x^2+y^2)/2}";
    fx_latex = "-2x e^{-(x^2+y^2)/2}";
    fy_latex = "-2y e^{-(x^2+y^2)/2}";
    hessian_latex = "\\left[\\begin{matrix}2(x^2-1)e^{-r^2/2} & 2xy e^{-r^2/2} \\\\ 2xy e^{-r^2/2} & 2(y^2-1)e^{-r^2/2}\\end{matrix}\\right]";
    const g = 2 * Math.exp(-0.5 * (x0 * x0 + y0 * y0));
    z0 = g;
    gx = -x0 * g;
    gy = -y0 * g;
    fxx = (x0 * x0 - 1) * g;
    fxy = x0 * y0 * g;
    fyy = (y0 * y0 - 1) * g;
  } else {
    f_latex = "\\sin(x)\\cos(y)";
    fx_latex = "\\cos(x)\\cos(y)";
    fy_latex = "-\\sin(x)\\sin(y)";
    hessian_latex = "\\left[\\begin{matrix}-\\sin x\\cos y & -\\cos x\\sin y \\\\ -\\cos x\\sin y & -\\sin x\\cos y\\end{matrix}\\right]";
    z0 = Math.sin(x0) * Math.cos(y0);
    gx = Math.cos(x0) * Math.cos(y0);
    gy = -Math.sin(x0) * Math.sin(y0);
    fxx = -Math.sin(x0) * Math.cos(y0);
    fxy = -Math.cos(x0) * Math.sin(y0);
    fyy = -Math.sin(x0) * Math.cos(y0);
  }

  const gradNorm = Math.hypot(gx, gy);
  const detH = fxx * fyy - fxy * fxy;
  let curvatureLabel = "Parabolic / Inflection Ridge (D ≈ 0)";
  if (detH > 1e-4) {
    curvatureLabel =
      fxx > 0 ? "Elliptic Bowl Up (D > 0, f_xx > 0)" : "Elliptic Bowl Down (D > 0, f_xx < 0)";
  } else if (detH < -1e-4) {
    curvatureLabel = "Hyperbolic Saddle Curvature (D < 0)";
  }

  const cConst = z0 - gx * x0 - gy * y0;
  const planeTerms: string[] = [];
  if (Math.abs(gx) > 1e-6) planeTerms.push(`${fmtNum(gx, 3)}x`);
  if (Math.abs(gy) > 1e-6) {
    planeTerms.push(
      planeTerms.length
        ? `${gy >= 0 ? "+ " : "- "}${fmtNum(Math.abs(gy), 3)}y`
        : `${fmtNum(gy, 3)}y`
    );
  }
  if (Math.abs(cConst) > 1e-6 || planeTerms.length === 0) {
    planeTerms.push(
      planeTerms.length
        ? `${cConst >= 0 ? "+ " : "- "}${fmtNum(Math.abs(cConst), 3)}`
        : fmtNum(cConst, 3)
    );
  }

  return {
    surface_id: surfaceId,
    f_latex,
    fx_latex,
    fy_latex,
    z0_latex: fmtNum(z0, 3),
    z0_float: roundTo(z0, 5),
    grad_x_latex: fmtNum(gx, 3),
    grad_y_latex: fmtNum(gy, 3),
    grad_x_float: roundTo(gx, 5),
    grad_y_float: roundTo(gy, 5),
    grad_norm_float: roundTo(gradNorm, 5),
    tangent_plane_latex: `z = ${planeTerms.join(" ")}`,
    hessian_latex,
    hessian_det_float: roundTo(detH, 5),
    curvature_label: curvatureLabel,
  };
}

// ============================================================================
// 3. ODE & 2D VECTOR FIELDS (Exact analytic solutions + div/curl + streamlines)
// ============================================================================

export function computeOdeAndFieldLocal(
  odeId: OdePresetId,
  x0: number,
  y0: number,
  fieldId: VectorFieldId
): OdeAnalyzeResponse {
  let ode_latex = "";
  let slope_at_ic: number | null = 0;
  let general_solution_latex = "";
  let particular_solution_latex = "";

  if (odeId === "logistic") {
    ode_latex = "\\frac{dy}{dx} = y\\left(1 - \\frac{y}{3}\\right)";
    slope_at_ic = roundTo(y0 * (1 - y0 / 3), 5);
    general_solution_latex = "y(x) = \\frac{3}{1 + C e^{-x}}";
    if (Math.abs(y0) < 1e-6) {
      particular_solution_latex = "y(x) = 0 \\;\\text{(lower equilibrium)}";
    } else if (Math.abs(y0 - 3) < 1e-6) {
      particular_solution_latex = "y(x) = 3 \\;\\text{(carrying capacity)}";
    } else {
      const cVal = ((3 - y0) / y0) * Math.exp(x0);
      const sign = cVal >= 0 ? "+" : "-";
      particular_solution_latex = `y(x) = \\frac{3}{1 ${sign} ${fmtNum(Math.abs(cVal), 3)}e^{-x}}`;
    }
  } else if (odeId === "exponential") {
    ode_latex = "\\frac{dy}{dx} = \\frac{1}{2}y";
    slope_at_ic = roundTo(0.5 * y0, 5);
    general_solution_latex = "y(x) = C e^{x/2}";
    const cVal = y0 * Math.exp(-0.5 * x0);
    particular_solution_latex =
      Math.abs(cVal) < 1e-6 ? "y(x) = 0" : `y(x) = ${fmtNum(cVal, 3)}e^{x/2}`;
  } else if (odeId === "circle") {
    ode_latex = "\\frac{dy}{dx} = -\\frac{x}{y}";
    slope_at_ic = Math.abs(y0) < 1e-6 ? null : roundTo(-x0 / y0, 5);
    general_solution_latex = "x^2 + y^2 = R^2";
    const r2 = x0 * x0 + y0 * y0;
    if (r2 < 1e-6) {
      particular_solution_latex = "x^2 + y^2 = 0 \\;\\text{(degenerate origin)}";
    } else {
      particular_solution_latex = `x^2 + y^2 = ${fmtNum(r2, 3)} \\;(R = ${fmtNum(Math.sqrt(r2), 3)})`;
    }
  } else {
    ode_latex = "\\frac{dy}{dx} = x - y";
    slope_at_ic = roundTo(x0 - y0, 5);
    general_solution_latex = "y(x) = x - 1 + C e^{-x}";
    const cVal = (y0 - x0 + 1) * Math.exp(x0);
    if (Math.abs(cVal) < 1e-6) {
      particular_solution_latex = "y(x) = x - 1 \\;\\text{(asymptote line)}";
    } else {
      const sign = cVal >= 0 ? "+" : "-";
      particular_solution_latex = `y(x) = x - 1 ${sign} ${fmtNum(Math.abs(cVal), 3)}e^{-x}`;
    }
  }

  let field_latex = "";
  let divergence_latex = "";
  let divergence_at_pt = 0;
  let curl_latex = "";
  let curl_at_pt = 0;
  let field_classification = "";

  if (fieldId === "vortex") {
    field_latex = "\\mathbf{F}(x, y) = \\langle -y,\\; x \\rangle";
    divergence_latex = "0";
    divergence_at_pt = 0;
    curl_latex = "2";
    curl_at_pt = 2;
    field_classification = "Incompressible Rotational Flow (div F = 0, curl F ≠ 0)";
  } else if (fieldId === "source") {
    field_latex = "\\mathbf{F}(x, y) = \\langle x,\\; y \\rangle";
    divergence_latex = "2";
    divergence_at_pt = 2;
    curl_latex = "0";
    curl_at_pt = 0;
    field_classification = "Irrotational Source/Sink (div F ≠ 0, curl F = 0)";
  } else if (fieldId === "saddle_field") {
    field_latex = "\\mathbf{F}(x, y) = \\langle x,\\; -y \\rangle";
    divergence_latex = "0";
    divergence_at_pt = 0;
    curl_latex = "0";
    curl_at_pt = 0;
    field_classification = "Harmonic / Divergence- & Curl-Free (div F = 0, curl F = 0)";
  } else {
    field_latex = "\\mathbf{F}(x, y) = \\langle x - y,\\; x + y \\rangle";
    divergence_latex = "2";
    divergence_at_pt = 2;
    curl_latex = "2";
    curl_at_pt = 2;
    field_classification = "Compressible Vortex / Spiral (div F ≠ 0, curl F ≠ 0)";
  }

  return {
    ode_id: odeId,
    ode_latex,
    slope_at_ic,
    general_solution_latex,
    particular_solution_latex,
    field_id: fieldId,
    field_latex,
    divergence_latex,
    divergence_at_pt,
    curl_latex,
    curl_at_pt,
    field_classification,
  };
}

export function integrateVectorStreamline(
  evalField: (x: number, y: number) => [number, number],
  x0: number,
  y0: number,
  dt: number,
  steps: number
): [number, number][] {
  const pts: [number, number][] = [[x0, y0]];
  let x = x0;
  let y = y0;
  for (let i = 0; i < steps; i++) {
    const [k1x, k1y] = evalField(x, y);
    if (Math.hypot(k1x, k1y) < 1e-5) break;
    const [k2x, k2y] = evalField(x + 0.5 * dt * k1x, y + 0.5 * dt * k1y);
    const [k3x, k3y] = evalField(x + 0.5 * dt * k2x, y + 0.5 * dt * k2y);
    const [k4x, k4y] = evalField(x + dt * k3x, y + dt * k3y);
    x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 4.5 || Math.abs(y) > 4.0) {
      break;
    }
    pts.push([x, y]);
  }
  return pts;
}

// ============================================================================
// 4. FOURIER SERIES & 1D HEAT/WAVE PDEs (Instant 60 fps exact modal engine)
// ============================================================================

export function computeFourierAndPdeLocal(
  waveformId: FourierWaveformId,
  nTerms: number,
  pdeId: PdePresetId,
  cParam: number,
  tVal: number
): FourierPdeResponse {
  const pi = Math.PI;
  let title = "";
  let piecewise_latex = "";
  let a0_latex = "0";
  let an_formula_latex = "0";
  let bn_formula_latex = "0";
  let series_latex = "";
  let a0Val = 0;
  let exactPower = 1;
  let hasJumpAtZero = false;
  let hasJumpAtPi = false;
  let coeffFn: (k: number) => [number, number] = () => [0, 0];
  let targetFn: (x: number) => number = () => 0;

  if (waveformId === "square") {
    title = "Square Wave (Odd Jump Discontinuity)";
    piecewise_latex = "f(x) = \\begin{cases} -1, & -\\pi < x < 0 \\\\ 1, & 0 < x < \\pi \\end{cases}";
    a0_latex = "0";
    an_formula_latex = "0";
    bn_formula_latex = "\\frac{2(1 - (-1)^n)}{n\\pi}";
    series_latex = "S_N(x) = \\sum_{k=1}^{\\lceil N/2 \\rceil} \\frac{4}{(2k-1)\\pi} \\sin\\big((2k-1)x\\big)";
    exactPower = 1.0;
    hasJumpAtZero = true;
    hasJumpAtPi = true;
    coeffFn = (k) => [0, k % 2 === 1 ? 4 / (k * pi) : 0];
    targetFn = (xv) => (xv > 1e-12 ? 1.0 : xv < -1e-12 ? -1.0 : 0.0);
  } else if (waveformId === "sawtooth") {
    title = "Sawtooth Ramp Wave";
    piecewise_latex = "f(x) = \\frac{x}{\\pi}, \\quad -\\pi < x < \\pi";
    a0_latex = "0";
    an_formula_latex = "0";
    bn_formula_latex = "\\frac{2(-1)^{n+1}}{n\\pi}";
    series_latex = "S_N(x) = \\sum_{n=1}^{N} \\frac{2(-1)^{n+1}}{n\\pi} \\sin(nx)";
    exactPower = 1 / 3;
    hasJumpAtPi = true;
    coeffFn = (k) => [0, (2 * (k % 2 === 1 ? 1 : -1)) / (k * pi)];
    targetFn = (xv) => xv / pi;
  } else if (waveformId === "triangle") {
    title = "Symmetric Triangle Wave (Continuous)";
    piecewise_latex = "f(x) = 1 - \\frac{2|x|}{\\pi}, \\quad -\\pi \\le x \\le \\pi";
    a0_latex = "0";
    an_formula_latex = "\\frac{4(1 - (-1)^n)}{n^2\\pi^2}";
    bn_formula_latex = "0";
    series_latex = "S_N(x) = \\sum_{k=1}^{\\lceil N/2 \\rceil} \\frac{8}{(2k-1)^2\\pi^2} \\cos\\big((2k-1)x\\big)";
    exactPower = 1 / 3;
    coeffFn = (k) => [k % 2 === 1 ? 8 / (k * k * pi * pi) : 0, 0];
    targetFn = (xv) => 1 - (2 * Math.abs(xv)) / pi;
  } else if (waveformId === "rectified_sine") {
    title = "Full-Wave Rectified Sine";
    piecewise_latex = "f(x) = |\\sin(x)|, \\quad -\\pi \\le x \\le \\pi";
    a0_latex = "\\frac{4}{\\pi}";
    an_formula_latex = "\\begin{cases} 0, & n=1 \\\\ -\\frac{2(1+(-1)^n)}{\\pi(n^2-1)}, & n \\ge 2 \\end{cases}";
    bn_formula_latex = "0";
    series_latex = "S_N(x) = \\frac{2}{\\pi} - \\frac{4}{\\pi} \\sum_{m=1}^{\\lfloor N/2 \\rfloor} \\frac{\\cos(2mx)}{4m^2 - 1}";
    a0Val = 4 / pi;
    exactPower = 0.5;
    coeffFn = (k) => [k >= 2 && k % 2 === 0 ? -4 / (pi * (k * k - 1)) : 0, 0];
    targetFn = (xv) => Math.abs(Math.sin(xv));
  } else {
    title = "Parabolic Pulse";
    piecewise_latex = "f(x) = 1 - \\left(\\frac{x}{\\pi}\\right)^2, \\quad -\\pi \\le x \\le \\pi";
    a0_latex = "\\frac{4}{3}";
    an_formula_latex = "\\frac{4(-1)^{n+1}}{n^2\\pi^2}";
    bn_formula_latex = "0";
    series_latex = "S_N(x) = \\frac{2}{3} + \\sum_{n=1}^{N} \\frac{4(-1)^{n+1}}{n^2\\pi^2} \\cos(nx)";
    a0Val = 4 / 3;
    exactPower = 8 / 15;
    coeffFn = (k) => [(4 * (k % 2 === 1 ? 1 : -1)) / (k * k * pi * pi), 0];
    targetFn = (xv) => 1 - (xv / pi) ** 2;
  }

  const harmonics: HarmonicItem[] = [];
  let partialPower = (a0Val * a0Val) / 4;
  for (let k = 1; k <= nTerms; k++) {
    const [an, bn] = coeffFn(k);
    const amp = Math.hypot(an, bn);
    partialPower += 0.5 * (an * an + bn * bn);
    harmonics.push({
      n: k,
      an: roundTo(an, 6),
      bn: roundTo(bn, 6),
      amplitude: roundTo(amp, 6),
    });
  }

  const numPts = 281;
  const x_grid: number[] = [];
  const target_y: number[] = [];
  const approx_y: number[] = [];
  let maxOvershoot = 0;
  // True Gibbs overshoot occurs outside the jump transition ramp (~ pi / (2*N))
  const jumpGuard = pi / (2 * Math.max(1, nTerms) + 1);

  for (let i = 0; i < numPts; i++) {
    const xv = -pi + (2 * pi * i) / (numPts - 1);
    const ty = targetFn(xv);
    let sy = 0.5 * a0Val;
    for (const h of harmonics) {
      if (h.an !== 0) sy += h.an * Math.cos(h.n * xv);
      if (h.bn !== 0) sy += h.bn * Math.sin(h.n * xv);
    }
    x_grid.push(roundTo(xv, 5));
    target_y.push(roundTo(ty, 5));
    approx_y.push(roundTo(sy, 5));

    const nearZeroJump = hasJumpAtZero && Math.abs(xv) < jumpGuard;
    const nearPiJump = hasJumpAtPi && Math.abs(Math.abs(xv) - pi) < jumpGuard;
    if (!nearZeroJump && !nearPiJump) {
      maxOvershoot = Math.max(maxOvershoot, Math.abs(sy - ty));
    }
  }

  const parsevalRatio = Math.min(100, (partialPower / exactPower) * 100);

  // --- Mode 2: 1D Heat / Wave PDE ---
  const pdePts = 161;
  const pdeX: number[] = [];
  for (let i = 0; i < pdePts; i++) {
    pdeX.push(roundTo((pi * i) / (pdePts - 1), 5));
  }

  let pde_title = "";
  let pde_latex = "";
  let bc_ic_latex = "";
  let modal_solution_latex = "";
  const modal_weights: PdeModalItem[] = [];

  for (let n = 1; n <= nTerms; n++) {
    let c0 = 0;
    let tf = 1;
    if (pdeId === "heat_plucked") {
      if (n === 1) {
        pde_title = "1D Heat Equation — Triangular Bar Cooling";
        pde_latex = "\\frac{\\partial u}{\\partial t} = \\alpha \\frac{\\partial^2 u}{\\partial x^2}, \\quad 0 < x < \\pi,\\; t > 0";
        bc_ic_latex = "u(0,t)=u(\\pi,t)=0, \\quad u(x,0)=\\min(x, \\pi-x)";
        modal_solution_latex = "u(x,t) = \\sum_{n=1}^{N} \\frac{4\\sin(n\\pi/2)}{n^2\\pi} e^{-\\alpha n^2 t} \\sin(nx)";
      }
      c0 = (4 * Math.sin((n * pi) / 2)) / (n * n * pi);
      tf = Math.exp(-cParam * n * n * tVal);
    } else if (pdeId === "heat_step") {
      if (n === 1) {
        pde_title = "1D Heat Equation — Central Thermal Pulse";
        pde_latex = "\\frac{\\partial u}{\\partial t} = \\alpha \\frac{\\partial^2 u}{\\partial x^2}, \\quad 0 < x < \\pi,\\; t > 0";
        bc_ic_latex = "u(0,t)=u(\\pi,t)=0, \\quad u(x,0)=\\mathbf{1}_{[\\pi/4,\\, 3\\pi/4]}(x)";
        modal_solution_latex = "u(x,t) = \\sum_{n=1}^{N} \\frac{2[\\cos(n\\pi/4)-\\cos(3n\\pi/4)]}{n\\pi} e^{-\\alpha n^2 t} \\sin(nx)";
      }
      c0 = (2 * (Math.cos((n * pi) / 4) - Math.cos((3 * n * pi) / 4))) / (n * pi);
      tf = Math.exp(-cParam * n * n * tVal);
    } else if (pdeId === "wave_plucked") {
      if (n === 1) {
        pde_title = "1D Wave Equation — Asymmetric Plucked String";
        pde_latex = "\\frac{\\partial^2 u}{\\partial t^2} = c^2 \\frac{\\partial^2 u}{\\partial x^2}, \\quad 0 < x < \\pi,\\; t > 0";
        bc_ic_latex = "u(0,t)=u(\\pi,t)=0, \\quad u_t(x,0)=0, \\quad \\text{pluck at } x=\\pi/3";
        modal_solution_latex = "u(x,t) = \\sum_{n=1}^{N} \\frac{9\\sin(n\\pi/3)}{n^2\\pi^2} \\cos(nct)\\sin(nx)";
      }
      c0 = (9 * Math.sin((n * pi) / 3)) / (n * n * pi * pi);
      tf = Math.cos(n * cParam * tVal);
    } else {
      if (n === 1) {
        pde_title = "1D Wave Equation — Two-Mode Harmonic Beat";
        pde_latex = "\\frac{\\partial^2 u}{\\partial t^2} = c^2 \\frac{\\partial^2 u}{\\partial x^2}, \\quad 0 < x < \\pi,\\; t > 0";
        bc_ic_latex = "u(0,t)=u(\\pi,t)=0, \\quad u(x,0)=\\sin(x)+0.45\\sin(3x), \\; u_t(x,0)=0";
        modal_solution_latex = "u(x,t) = \\cos(ct)\\sin(x) + 0.45\\cos(3ct)\\sin(3x)";
      }
      c0 = n === 1 ? 1.0 : n === 3 ? 0.45 : 0.0;
      tf = Math.cos(n * cParam * tVal);
    }
    modal_weights.push({
      n,
      initial_coeff: roundTo(c0, 6),
      current_coeff: roundTo(c0 * tf, 6),
      temporal_factor: roundTo(tf, 6),
    });
  }

  const u_initial: number[] = [];
  const u_current: number[] = [];
  for (const xv of pdeX) {
    let s0 = 0;
    let st = 0;
    for (const m of modal_weights) {
      if (m.initial_coeff === 0) continue;
      const sn = Math.sin(m.n * xv);
      s0 += m.initial_coeff * sn;
      st += m.current_coeff * sn;
    }
    u_initial.push(roundTo(s0, 5));
    u_current.push(roundTo(st, 5));
  }

  const modalEnergy =
    0.5 * pi * modal_weights.reduce((acc, m) => acc + m.current_coeff * m.current_coeff, 0);

  return {
    fourier: {
      waveform_id: waveformId,
      title,
      piecewise_latex,
      a0_latex,
      an_formula_latex,
      bn_formula_latex,
      series_latex,
      harmonics,
      x_grid,
      target_y,
      approx_y,
      parseval_exact: roundTo(exactPower, 6),
      parseval_partial: roundTo(partialPower, 6),
      parseval_ratio_pct: roundTo(parsevalRatio, 2),
      max_overshoot: roundTo(maxOvershoot, 4),
    },
    pde: {
      pde_id: pdeId,
      pde_title,
      pde_latex,
      bc_ic_latex,
      modal_solution_latex,
      x_grid: pdeX,
      u_initial,
      u_current,
      modal_weights,
      modal_energy: roundTo(modalEnergy, 5),
    },
  };
}

// ============================================================================
// 5. COMPLEX ANALYSIS (Conformal Grid Warping + Cauchy-Riemann + Residues)
// ============================================================================

type Cpx = [number, number];

function cAdd(a: Cpx, b: Cpx): Cpx {
  return [a[0] + b[0], a[1] + b[1]];
}
function cMul(a: Cpx, b: Cpx): Cpx {
  return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
}
function cDiv(a: Cpx, b: Cpx): Cpx | null {
  const denom = b[0] * b[0] + b[1] * b[1];
  if (denom < 1e-12) return null;
  return [(a[0] * b[0] + a[1] * b[1]) / denom, (a[1] * b[0] - a[0] * b[1]) / denom];
}
function cAbs(a: Cpx): number {
  return Math.hypot(a[0], a[1]);
}

export function evalConformalMap(mapId: ConformalMapId, z: Cpx): Cpx | null {
  const [x, y] = z;
  if (mapId === "quadratic") return [x * x - y * y, 2 * x * y];
  if (mapId === "exponential") {
    const ex = Math.exp(x);
    if (!Number.isFinite(ex) || ex > 1e6) return null;
    return [ex * Math.cos(y), ex * Math.sin(y)];
  }
  if (mapId === "mobius_cayley") {
    return cDiv([x, y - 1], [x, y + 1]);
  }
  if (mapId === "joukowsky") {
    const inv = cDiv([1, 0], z);
    if (!inv) return null;
    return cAdd(z, inv);
  }
  if (mapId === "inversion") {
    return cDiv([1, 0], z);
  }
  // non_holomorphic: zbar + 0.5*z = 1.5x - 0.5i*y
  return [1.5 * x, -0.5 * y];
}

function evalConformalDerivative(mapId: ConformalMapId, z: Cpx): Cpx | null {
  if (mapId === "non_holomorphic") return null;
  if (mapId === "quadratic") return [2 * z[0], 2 * z[1]];
  if (mapId === "exponential") return evalConformalMap("exponential", z);
  if (mapId === "mobius_cayley") {
    const denom = cMul([z[0], z[1] + 1], [z[0], z[1] + 1]);
    return cDiv([0, 2], denom);
  }
  if (mapId === "joukowsky") {
    const z2 = cMul(z, z);
    const inv2 = cDiv([1, 0], z2);
    if (!inv2) return null;
    return [1 - inv2[0], -inv2[1]];
  }
  // inversion: -1/z^2
  const z2 = cMul(z, z);
  return cDiv([-1, 0], z2);
}

const CONFORMAL_META: Record<
  ConformalMapId,
  {
    title: string;
    f_latex: string;
    u_latex: string;
    v_latex: string;
    ux_latex: string;
    uy_latex: string;
    vx_latex: string;
    vy_latex: string;
    derivative_latex: string;
    pole?: Cpx;
  }
> = {
  quadratic: {
    title: "Complex Square Map (Angle-Doubling)",
    f_latex: "f(z) = z^2",
    u_latex: "x^2 - y^2",
    v_latex: "2xy",
    ux_latex: "2x",
    uy_latex: "-2y",
    vx_latex: "2y",
    vy_latex: "2x",
    derivative_latex: "f'(z) = 2z",
  },
  exponential: {
    title: "Complex Exponential Map",
    f_latex: "f(z) = e^z",
    u_latex: "e^x\\cos y",
    v_latex: "e^x\\sin y",
    ux_latex: "e^x\\cos y",
    uy_latex: "-e^x\\sin y",
    vx_latex: "e^x\\sin y",
    vy_latex: "e^x\\cos y",
    derivative_latex: "f'(z) = e^z",
  },
  mobius_cayley: {
    title: "Cayley Möbius Transform (Upper Half-Plane → Disk)",
    f_latex: "f(z) = \\frac{z - i}{z + i}",
    u_latex: "\\frac{x^2 + y^2 - 1}{x^2 + (y+1)^2}",
    v_latex: "\\frac{-2x}{x^2 + (y+1)^2}",
    ux_latex: "\\frac{4x(y+1)}{(x^2+(y+1)^2)^2}",
    uy_latex: "\\frac{2(x^2-(y+1)^2)}{(x^2+(y+1)^2)^2}",
    vx_latex: "\\frac{2(x^2-(y+1)^2)}{(x^2+(y+1)^2)^2}",
    vy_latex: "\\frac{4x(y+1)}{(x^2+(y+1)^2)^2}",
    derivative_latex: "f'(z) = \\frac{2i}{(z + i)^2}",
    pole: [0, -1],
  },
  joukowsky: {
    title: "Joukowsky Aerodynamic Transform",
    f_latex: "f(z) = z + \\frac{1}{z}",
    u_latex: "x\\left(1 + \\frac{1}{x^2+y^2}\\right)",
    v_latex: "y\\left(1 - \\frac{1}{x^2+y^2}\\right)",
    ux_latex: "1 - \\frac{x^2-y^2}{(x^2+y^2)^2}",
    uy_latex: "-\\frac{2xy}{(x^2+y^2)^2}",
    vx_latex: "\\frac{2xy}{(x^2+y^2)^2}",
    vy_latex: "1 - \\frac{x^2-y^2}{(x^2+y^2)^2}",
    derivative_latex: "f'(z) = 1 - \\frac{1}{z^2}",
    pole: [0, 0],
  },
  inversion: {
    title: "Complex Inversion (Circle-Line Duality)",
    f_latex: "f(z) = \\frac{1}{z}",
    u_latex: "\\frac{x}{x^2+y^2}",
    v_latex: "\\frac{-y}{x^2+y^2}",
    ux_latex: "\\frac{y^2-x^2}{(x^2+y^2)^2}",
    uy_latex: "\\frac{-2xy}{(x^2+y^2)^2}",
    vx_latex: "\\frac{2xy}{(x^2+y^2)^2}",
    vy_latex: "\\frac{y^2-x^2}{(x^2+y^2)^2}",
    derivative_latex: "f'(z) = -\\frac{1}{z^2}",
    pole: [0, 0],
  },
  non_holomorphic: {
    title: "Non-Holomorphic Benchmark (Conjugate Distortion)",
    f_latex: "f(z) = \\bar{z} + \\frac{1}{2}z",
    u_latex: "\\frac{3}{2}x",
    v_latex: "-\\frac{1}{2}y",
    ux_latex: "\\frac{3}{2}",
    uy_latex: "0",
    vx_latex: "0",
    vy_latex: "-\\frac{1}{2}",
    derivative_latex: "\\frac{\\partial f}{\\partial \\bar{z}} = 1 \\neq 0 \\;\\text{(Not complex-differentiable)}",
  },
};

export function computeComplexLocal(params: {
  map_id: ConformalMapId;
  x0: number;
  y0: number;
  grid_radius: number;
  contour_id: ContourPresetId;
  contour_x: number;
  contour_y: number;
  contour_r: number;
}): ComplexAnalyzeResponse {
  const { map_id, x0, y0, grid_radius, contour_id, contour_x, contour_y, contour_r } = params;
  const meta = CONFORMAL_META[map_id];
  const z0: Cpx = [x0, y0];
  const atPole =
    meta.pole !== undefined && Math.hypot(x0 - meta.pole[0], y0 - meta.pole[1]) < 1e-6;
  const w0 = atPole ? null : evalConformalMap(map_id, z0);
  const fp = atPole ? null : evalConformalDerivative(map_id, z0);

  let point_status: ComplexAnalyzeResponse["conformal"]["point_status"] = "regular";
  let cr_verdict = "Holomorphic and conformal at z₀ (uₓ = vᵧ, uᵧ = −vₓ).";
  if (atPole) {
    point_status = "singular";
    cr_verdict = "Pole at z₀. The map and its derivative are undefined.";
  } else if (map_id === "non_holomorphic") {
    point_status = "non_holomorphic";
    cr_verdict = "Non-holomorphic (uₓ ≠ vᵧ). Angles are NOT preserved.";
  } else if (w0 === null || fp === null) {
    point_status = "numeric_limit";
    cr_verdict = "Point exceeds numerical range.";
  } else if (cAbs(fp) < 1e-7) {
    point_status = "critical";
    cr_verdict = "Holomorphic critical point (f'(z₀) = 0). Local angles double/scale.";
  }

  const mag = fp ? roundTo(cAbs(fp), 4) : null;
  const rotDeg =
    fp && cAbs(fp) > 1e-7 ? roundTo((Math.atan2(fp[1], fp[0]) * 180) / Math.PI, 2) : null;

  // Build conformal grid curves — split segments cleanly across poles or big jumps!
  const PLOT_LIMIT = 14.0;
  const MAX_STEP_JUMP = 4.5;
  const offsets = [-grid_radius, -0.5 * grid_radius, 0, 0.5 * grid_radius, grid_radius];
  const samples = 65;
  const curves: GridCurve[] = [];

  for (const family of ["horizontal", "vertical"] as const) {
    for (const offset of offsets) {
      const level = (family === "horizontal" ? y0 : x0) + offset;
      let segment: GridCurve | null = null;
      let prevW: Cpx | null = null;
      for (let i = 0; i < samples; i++) {
        const t = -grid_radius + (2 * grid_radius * i) / (samples - 1);
        const z: Cpx = family === "horizontal" ? [x0 + t, level] : [level, y0 + t];
        const nearPole =
          meta.pole !== undefined && Math.hypot(z[0] - meta.pole[0], z[1] - meta.pole[1]) < 0.035;
        const w = nearPole ? null : evalConformalMap(map_id, z);
        if (!w || cAbs(w) > PLOT_LIMIT) {
          segment = null;
          prevW = null;
          continue;
        }
        if (prevW && Math.hypot(w[0] - prevW[0], w[1] - prevW[1]) > MAX_STEP_JUMP) {
          segment = null;
        }
        if (!segment) {
          segment = {
            family,
            level: roundTo(level, 3),
            z_points: [],
            w_points: [],
          };
          curves.push(segment);
        }
        segment.z_points.push([roundTo(z[0], 4), roundTo(z[1], 4)]);
        segment.w_points.push([roundTo(w[0], 4), roundTo(w[1], 4)]);
        prevW = w;
      }
    }
  }

  // --- Mode 2: Poles & Residue Contours ---
  type PoleSpec = {
    label: string;
    x: number;
    y: number;
    order: number;
    resLatex: string;
    resRe: number;
    resIm: number;
  };
  let contourTitle = "";
  let integrandLatex = "";
  let specs: PoleSpec[] = [];

  if (contour_id === "simple_poles_unit") {
    contourTitle = "Pair of Conjugate Simple Poles";
    integrandLatex = "g(z) = \\frac{1}{z^2 + 1}";
    specs = [
      { label: "z₁ = i", x: 0, y: 1, order: 1, resLatex: "-\\frac{i}{2}", resRe: 0, resIm: -0.5 },
      { label: "z₂ = −i", x: 0, y: -1, order: 1, resLatex: "\\frac{i}{2}", resRe: 0, resIm: 0.5 },
    ];
  } else if (contour_id === "double_pole") {
    contourTitle = "Second-Order Pole with Exponential Numerator";
    integrandLatex = "g(z) = \\frac{e^z}{(z - 1)^2}";
    specs = [
      { label: "z₁ = 1", x: 1, y: 0, order: 2, resLatex: "e", resRe: Math.E, resIm: 0 },
    ];
  } else if (contour_id === "trig_singularity") {
    contourTitle = "Removable Cancellation & Order-3 Origin Pole";
    integrandLatex = "g(z) = \\frac{\\sin(z)}{z^4}";
    specs = [
      { label: "z₁ = 0", x: 0, y: 0, order: 3, resLatex: "-\\frac{1}{6}", resRe: -1 / 6, resIm: 0 },
    ];
  } else {
    contourTitle = "Asymmetric Rational Poles on Real Axis";
    integrandLatex = "g(z) = \\frac{2z + 3}{z(z - 2)}";
    specs = [
      { label: "z₁ = 0", x: 0, y: 0, order: 1, resLatex: "-\\frac{3}{2}", resRe: -1.5, resIm: 0 },
      { label: "z₂ = 2", x: 2, y: 0, order: 1, resLatex: "\\frac{7}{2}", resRe: 3.5, resIm: 0 },
    ];
  }

  let integralStatus: "defined" | "undefined" | "indeterminate" = "defined";
  let sumRe = 0;
  let sumIm = 0;
  let enclosedCount = 0;
  const enclosedLabels: string[] = [];

  const poles: PoleInfo[] = specs.map((p) => {
    const dist = Math.hypot(p.x - contour_x, p.y - contour_y);
    const diff = Math.abs(dist - contour_r);
    let position: PoleInfo["position"];
    if (diff < 1e-6) {
      position = "on_contour";
      integralStatus = "undefined";
    } else if (diff < 0.03) {
      position = "near_contour";
      if (integralStatus === "defined") integralStatus = "indeterminate";
    } else {
      position = dist < contour_r ? "inside" : "outside";
    }
    if (position === "inside") {
      sumRe += p.resRe;
      sumIm += p.resIm;
      enclosedCount += 1;
      enclosedLabels.push(p.label);
    }
    return {
      label: p.label,
      x: p.x,
      y: p.y,
      order: p.order,
      residue_latex: p.resLatex,
      residue_re: roundTo(p.resRe, 5),
      residue_im: roundTo(p.resIm, 5),
      position,
      inside_contour: position === "inside" ? true : position === "outside" ? false : null,
    };
  });

  // 2*pi*i * (sumRe + i*sumIm) = (-2*pi*sumIm) + i*(2*pi*sumRe)
  let integralRe: number | null = null;
  let integralIm: number | null = null;
  let integralLatex: string | null = null;

  if (integralStatus === "defined") {
    integralRe = roundTo(-2 * Math.PI * sumIm, 5);
    integralIm = roundTo(2 * Math.PI * sumRe, 5);

    if (enclosedCount === 0) {
      integralLatex = "0";
    } else if (contour_id === "simple_poles_unit") {
      if (enclosedCount === 2) integralLatex = "0";
      else if (enclosedLabels[0] === "z₁ = i") integralLatex = "\\pi";
      else integralLatex = "-\\pi";
    } else if (contour_id === "double_pole") {
      integralLatex = "2\\pi i e";
    } else if (contour_id === "trig_singularity") {
      integralLatex = "-\\frac{\\pi i}{3}";
    } else {
      if (enclosedCount === 2) integralLatex = "4\\pi i";
      else if (enclosedLabels[0] === "z₁ = 0") integralLatex = "-3\\pi i";
      else integralLatex = "7\\pi i";
    }
  }

  return {
    conformal: {
      map_id,
      title: meta.title,
      f_latex: meta.f_latex,
      u_latex: meta.u_latex,
      v_latex: meta.v_latex,
      ux_latex: meta.ux_latex,
      uy_latex: meta.uy_latex,
      vx_latex: meta.vx_latex,
      vy_latex: meta.vy_latex,
      is_holomorphic: point_status === "regular" || point_status === "critical",
      cr_verdict,
      derivative_latex: meta.derivative_latex,
      z0: [roundTo(x0, 3), roundTo(y0, 3)],
      point_status,
      plot_clipped: w0 !== null && cAbs(w0) > PLOT_LIMIT,
      w0: w0 ? [roundTo(w0[0], 4), roundTo(w0[1], 4)] : null,
      f_prime_val: fp ? [roundTo(fp[0], 4), roundTo(fp[1], 4)] : null,
      magnification: mag,
      rotation_deg: rotDeg,
      curves,
    },
    contour: {
      contour_id,
      title: contourTitle,
      integrand_latex: integrandLatex,
      contour_x,
      contour_y,
      contour_r,
      poles,
      integral_status: integralStatus,
      integral_latex: integralLatex,
      integral_re: integralRe,
      integral_im: integralIm,
      enclosed_count: enclosedCount,
    },
  };
}
