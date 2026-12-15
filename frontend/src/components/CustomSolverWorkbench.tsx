import { useState } from "react";
import {
  Sparkles,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  FunctionSquare,
} from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { MathInput } from "@/engine/math/MathInput";
import { solveCustomProblem } from "@/services/casApi";
import type { CustomSolveResponse, SolveOperationId } from "@/types/math";

const PRESET_EXAMPLES: Array<{
  label: string;
  op: SolveOperationId;
  latex: string;
  variable: string;
  lower?: string;
  upper?: string;
  limitPt?: string;
}> = [
  {
    label: "Quadratic Equation",
    op: "solve",
    latex: "2x^2 - 7x + 3 = 0",
    variable: "x",
  },
  {
    label: "Trig Equation",
    op: "solve",
    latex: "\\sin(2x) = \\frac{1}{2}",
    variable: "x",
  },
  {
    label: "Product & Chain Derivative",
    op: "differentiate",
    latex: "x^2 e^{3x}",
    variable: "x",
  },
  {
    label: "Integration by Parts",
    op: "integrate",
    latex: "x \\cos(2x)",
    variable: "x",
  },
  {
    label: "Definite Integral",
    op: "integrate",
    latex: "3x^2 + 4x",
    variable: "x",
    lower: "0",
    upper: "2",
  },
  {
    label: "Indeterminate Limit",
    op: "limit",
    latex: "\\frac{\\sin(3x)}{x}",
    variable: "x",
    limitPt: "0",
  },
  {
    label: "Factor Cubic",
    op: "factor",
    latex: "x^3 - 6x^2 + 11x - 6",
    variable: "x",
  },
];

function ComplexArgand({ point }: { point: readonly [number, number] }) {
  const [showConjugate, setShowConjugate] = useState(true);
  const [a, b] = point;
  // One common scale on both axes. The coordinates are approximate; the
  // exact symbolic components, modulus and argument remain in the derivation.
  const max = Math.max(1, Math.abs(a), Math.abs(b));
  const extent = max * 1.25;
  const center = 140;
  const scale = 105 / extent;
  const px = center + a * scale;
  const py = center - b * scale;
  const cy = center + b * scale;
  const fmt = (n: number) => Number(n.toPrecision(6)).toString();
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 space-y-2" aria-label="Argand diagram">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-slate-800">Argand diagram</h3>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={showConjugate} onChange={(event) => setShowConjugate(event.target.checked)} />
          Show conjugate
        </label>
      </div>
      <svg viewBox="0 0 280 280" className="w-full max-w-[340px] mx-auto" role="img" aria-label={`Complex point real ${fmt(a)}, imaginary ${fmt(b)}; equal axis scales`}>
        {[-1, -0.5, 0.5, 1].map((v) => (
          <g key={v} stroke="#e2e8f0" strokeWidth="1">
            <line x1={center + v * 105} y1="25" x2={center + v * 105} y2="255" />
            <line x1="25" y1={center - v * 105} x2="255" y2={center - v * 105} />
          </g>
        ))}
        <line x1="15" y1={center} x2="265" y2={center} stroke="#64748b" strokeWidth="1.5" />
        <line x1={center} y1="15" x2={center} y2="265" stroke="#64748b" strokeWidth="1.5" />
        <g fill="#475569" fontSize="10">
          <text x="265" y="133" textAnchor="end">Re</text>
          <text x="147" y="17">Im</text>
          <text x="132" y="153" textAnchor="end">0</text>
          <text x="245" y="153" textAnchor="middle">{fmt(extent)}</text>
          <text x="35" y="153" textAnchor="middle">{fmt(-extent)}</text>
          <text x="134" y="38" textAnchor="end">{fmt(extent)}</text>
          <text x="134" y="248" textAnchor="end">{fmt(-extent)}</text>
        </g>
        {showConjugate && b !== 0 && (
          <g stroke="#2563eb" strokeWidth="1.8" strokeDasharray="4 3">
            <line x1={center} y1={center} x2={px} y2={cy} />
            <line x1={px} y1={py} x2={px} y2={cy} opacity="0.45" />
            <circle cx={px} cy={cy} r="4" strokeDasharray="none" fill="#2563eb" />
          </g>
        )}
        <line x1={center} y1={center} x2={px} y2={py} stroke="#047857" strokeWidth="2.2" />
        <circle cx={px} cy={py} r="4.5" fill="#047857" />
      </svg>
      <p className="font-medium text-emerald-800">● z ≈ ({fmt(a)}, {fmt(b)})</p>
      {showConjugate && <p className="font-medium text-blue-700">● conjugate ≈ ({fmt(a)}, {fmt(-b)}){b === 0 ? " — coincides with z" : " — reflection across the real axis"}</p>}
      <p className="text-slate-500">Equal axis scales; plotted coordinates are approximate. See the symbolic working for exact values.</p>
    </section>
  );
}

export function CustomSolverWorkbench() {
  const [operation, setOperation] = useState<SolveOperationId>("solve");
  const [expressionLatex, setExpressionLatex] = useState<string>("2x^2 - 7x + 3 = 0");
  const [variable, setVariable] = useState<string>("x");
  const [domain, setDomain] = useState<"real" | "complex">("real");
  const [derivativeOrder, setDerivativeOrder] = useState<number>(1);
  const [lowerBound, setLowerBound] = useState<string>("");
  const [upperBound, setUpperBound] = useState<string>("");
  const [solveLower, setSolveLower] = useState<string>("");
  const [solveUpper, setSolveUpper] = useState<string>("");
  const [odeX0, setOdeX0] = useState<string>("");
  const [odeY0, setOdeY0] = useState<string>("");
  const [numLower, setNumLower] = useState<string>("");
  const [numUpper, setNumUpper] = useState<string>("");
  const [numSteps, setNumSteps] = useState<number>(8);
  const isNumerical = operation === "bisection" || operation === "iterate" || operation === "trapezium";
  const [limitPoint, setLimitPoint] = useState<string>("0");
  const [limitDirection, setLimitDirection] = useState<"+-" | "+" | "-">("+-");

  const [loading, setLoading] = useState<boolean>(false);
  const [response, setResponse] = useState<CustomSolveResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const rawPoint = (response as (CustomSolveResponse & { complex_point?: unknown }) | null)?.complex_point;
  const complexPoint: [number, number] | null =
    response?.status === "solved" && Array.isArray(rawPoint) && rawPoint.length === 2 &&
    rawPoint.every((v: unknown) => typeof v === "number" && Number.isFinite(v))
      ? [rawPoint[0] as number, rawPoint[1] as number] : null;

  const handleSolve = async () => {
    if (!expressionLatex.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await solveCustomProblem({
        expression_latex: expressionLatex.trim(),
        operation,
        variable: operation === "ode" || isNumerical ? "x" : variable.trim() || "x",
        numerical_steps: isNumerical ? numSteps : 8,
        domain: operation === "ode" || isNumerical ? "real" : domain,
        derivative_order: derivativeOrder,
        lower_bound_latex: (isNumerical ? numLower.trim() : operation === "ode" ? odeX0.trim() : operation === "solve" && domain === "real" ? solveLower.trim() : operation === "integrate" ? lowerBound.trim() : "") || null,
        upper_bound_latex: (isNumerical ? (operation === "iterate" ? "" : numUpper.trim()) : operation === "ode" ? odeY0.trim() : operation === "solve" && domain === "real" ? solveUpper.trim() : operation === "integrate" ? upperBound.trim() : "") || null,
        limit_point_latex: operation === "limit" ? limitPoint.trim() || "0" : null,
        limit_direction: limitDirection,
      });
      setResponse(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "SymPy CAS solver unreachable.");
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (preset: (typeof PRESET_EXAMPLES)[number]) => {
    setOperation(preset.op);
    setExpressionLatex(preset.latex);
    setVariable(preset.variable);
    setLowerBound(preset.lower ?? "");
    setUpperBound(preset.upper ?? "");
    setSolveLower("");
    setSolveUpper("");
    setOdeX0("");
    setOdeY0("");
    setNumLower("");
    setNumUpper("");
    setNumSteps(8);
    setLimitPoint(preset.limitPt ?? "0");
    setResponse(null);
    setErrorMsg(null);
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800 ring-1 ring-indigo-200">
          <FunctionSquare size={13} />
          <span>SymPy Symbolic Computation Engine</span>
        </div>
        <h2 className="text-lg font-bold text-slate-950">
          Custom Problem Solver &amp; Step-by-Step Derivation
        </h2>
        <p className="text-xs text-slate-500">
          Enter any equation, derivative, indefinite/definite integral, limit, or algebraic expression using the visual math keyboard or LaTeX.
        </p>

        {/* Quick Examples Bar */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold text-slate-500 uppercase">
            Examples:
          </span>
          {PRESET_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => applyPreset(ex)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-white"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Input & Operation Controls */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-6">
          <div>
            <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-700 uppercase">
              1. Select Operation
            </label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(
                [
                  { id: "solve", label: "Solve (= 0)" },
                  { id: "differentiate", label: "Differentiate" },
                  { id: "integrate", label: "Integrate" },
                  { id: "limit", label: "Limit" },
                  { id: "simplify", label: "Simplify" },
                  { id: "factor", label: "Factor" },
                  { id: "expand", label: "Expand" },
                  { id: "ode", label: "Differential Eq." },
                  { id: "bisection", label: "Root / Bisection" },
                  { id: "iterate", label: "Fixed-point" },
                  { id: "trapezium", label: "Trapezium" },
                ] as const
              ).map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setOperation(op.id)}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    operation === op.id
                      ? "border-slate-900 bg-slate-900 text-white shadow-2xs"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                  }`}
                >
                  {op.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold tracking-wide text-slate-700 uppercase">
              2. Enter Expression or Equation (LaTeX / Math Keyboard)
            </label>
            <MathInput
              value={expressionLatex}
              onChange={setExpressionLatex}
              placeholder="e.g. 2x^2 - 7x + 3 = 0 or x \sin(2x)"
            />
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500">Raw LaTeX:</span>
              <input
                type="text"
                value={expressionLatex}
                onChange={(e) => setExpressionLatex(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-800 focus:border-slate-400 focus:bg-white focus:outline-none"
                placeholder="Type or edit raw LaTeX directly..."
              />
            </div>
          </div>

          {/* Operation-Specific Parameters */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">Variable</label>
              <input
                type="text"
                maxLength={1}
                value={operation === "ode" || isNumerical ? "x" : variable}
                disabled={operation === "ode" || isNumerical}
                onChange={(e) => setVariable(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono font-semibold"
              />
            </div>

            {(operation === "solve" || operation === "simplify" || operation === "expand") && (
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Domain</label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value as "real" | "complex")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-medium"
                >
                  <option value="real">Real (ℝ)</option>
                  <option value="complex">Complex (ℂ)</option>
                </select>
              </div>
            )}

            {operation === "solve" && domain === "real" && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Trig interval lower (optional)</label>
                  <input type="text" value={solveLower} onChange={(e) => setSolveLower(e.target.value)} placeholder="0" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Trig interval upper (optional)</label>
                  <input type="text" value={solveUpper} onChange={(e) => setSolveUpper(e.target.value)} placeholder="2\pi" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono" />
                </div>
                <p className="col-span-full text-xs text-slate-600">Real trigonometry uses radians. Enter both bounds for a closed interval, including endpoints, or leave both blank for general solutions. Convert degrees using π/180. Interval solving supports affine sine, cosine, tangent and auxiliary-angle patterns; other equations need blank bounds.</p>
              </>
            )}

            {isNumerical && (
              <>
                <p className="col-span-full text-xs text-slate-600">Real rational polynomials in x, degree at most four. {operation === "iterate" ? "Enter g(x) for x(n+1)=g(x(n)). Finite iteration does not prove convergence." : operation === "bisection" ? "Enter f(x) for f(x)=0. A sign change proves existence, not uniqueness." : "Enter f(x) to approximate its definite integral."} Use explicit multiplication, e.g. 2*x.</p>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">{operation === "iterate" ? "Starting x₀" : "Lower bound"}</label>
                  <input type="text" value={numLower} onChange={(e) => setNumLower(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono" />
                </div>
                {operation !== "iterate" && <div>
                  <label className="mb-1 block font-semibold text-slate-600">Upper bound</label>
                  <input type="text" value={numUpper} onChange={(e) => setNumUpper(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono" />
                </div>}
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">{operation === "trapezium" ? "Number of strips" : "Number of iterations"}</label>
                  <select value={numSteps} onChange={(e) => setNumSteps(Number(e.target.value))} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono">
                    {Array.from({length: 20}, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </>
            )}

            {operation === "ode" && (
              <>
                <p className="col-span-full text-xs text-slate-600">Enter the right-hand side of dy/dx only, using x and y (real numbers). Supported: P(x), P(x)y, P(x)/y, P(x)y², with a rational polynomial P of degree at most four. Use explicit multiplication, e.g. 2*x*y. Both initial values are optional together.</p>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Initial x₀ (optional)</label>
                  <input type="text" value={odeX0} onChange={(e) => setOdeX0(e.target.value)} placeholder="0" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Initial y₀ (optional)</label>
                  <input type="text" value={odeY0} onChange={(e) => setOdeY0(e.target.value)} placeholder="3" className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono" />
                </div>
              </>
            )}

            {operation === "differentiate" && (
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Order (n)</label>
                <select
                  value={derivativeOrder}
                  onChange={(e) => setDerivativeOrder(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-medium"
                >
                  {[1, 2, 3, 4, 5].map((ord) => (
                    <option key={ord} value={ord}>
                      {ord === 1 ? "1st (d/dx)" : `${ord}th (d^${ord}/dx^${ord})`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {operation === "integrate" && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Lower Bound (opt)
                  </label>
                  <input
                    type="text"
                    value={lowerBound}
                    onChange={(e) => setLowerBound(e.target.value)}
                    placeholder="e.g. 0"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">
                    Upper Bound (opt)
                  </label>
                  <input
                    type="text"
                    value={upperBound}
                    onChange={(e) => setUpperBound(e.target.value)}
                    placeholder="e.g. 2"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                  />
                </div>
              </>
            )}

            {operation === "limit" && (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Approaches</label>
                  <input
                    type="text"
                    value={limitPoint}
                    onChange={(e) => setLimitPoint(e.target.value)}
                    placeholder="0 or oo"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600">Direction</label>
                  <select
                    value={limitDirection}
                    onChange={(e) => setLimitDirection(e.target.value as "+-" | "+" | "-")}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-medium"
                  >
                    <option value="+-">Two-sided (±)</option>
                    <option value="+">Right-hand (+)</option>
                    <option value="-">Left-hand (−)</option>
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={loading || !expressionLatex.trim()}
              onClick={handleSolve}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
            >
              <Play size={14} />
              <span>{loading ? "Computing with SymPy..." : "Solve Symbolically"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setExpressionLatex("");
                setSolveLower("");
                setSolveUpper("");
                setOdeX0("");
                setOdeY0("");
                setNumLower("");
                setNumUpper("");
                setNumSteps(8);
                setResponse(null);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={13} />
              Clear
            </button>
          </div>
        </div>

        {/* Right: Exact Symbolic Output & Step-by-Step Derivation */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-6">
          <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
            <Sparkles size={14} className="text-indigo-600" />
            <span>Symbolic Result &amp; Step-by-Step Derivation</span>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!response && !errorMsg && (
            <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
              <p className="font-medium text-slate-700">Ready for symbolic evaluation</p>
              <p className="mt-1">
                Enter an expression or equation on the left and click{" "}
                <strong>Solve Symbolically</strong>.
              </p>
            </div>
          )}

          {response && response.status === "syntax_error" && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              <span>{response.message}</span>
            </div>
          )}

          {response && response.status === "unsolvable" && (
            <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">{
                    response.message === "The improper integral diverges; no finite integral value." &&
                    response.steps.some((st) => st.rule_label === "Divergence")
                      ? "Verified divergence"
                      : response.message.startsWith("Two-sided limit does not exist:") &&
                        response.steps.some((st) => st.rule_label === "Left-hand limit") &&
                        response.steps.some((st) => st.rule_label === "Right-hand limit")
                        ? "Verified nonexistence of limit"
                        : "No verified result"
                  }</p>
                  <p className="mt-1">{response.message || "The solver could not establish a reliable result."}</p>
                </div>
              </div>
              {response.result_latex && (
                <div className="mt-2 overflow-x-auto rounded-lg bg-white px-3 py-2.5">
                  <MathDisplay latex={response.result_latex} />
                </div>
              )}
            </div>
          )}

          {response && response.status === "solved" && (
            <div className="space-y-3">
              {/* Final Exact Answer Banner */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  <span>{response.message}</span>
                </div>
                {response.result_latex && (
                  <div className="mt-2 overflow-x-auto rounded-lg bg-white px-3 py-2.5 text-slate-950 shadow-2xs">
                    <MathDisplay latex={response.result_latex} />
                  </div>
                )}
                {response.numeric_approximations.length > 0 && (
                  <div className="mt-2 font-mono text-xs text-emerald-900">
                    Decimal: {response.numeric_approximations.join("  |  ")}
                  </div>
                )}
              </div>

            </div>
          )}
              {/* Derivation Steps */}
              {complexPoint && <ComplexArgand point={complexPoint} />}

              {response && (response.status === "solved" || response.status === "unsolvable") && response.steps.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                    Step-by-Step Working
                  </div>
                  {response.steps.map((st) => (
                    <div
                      key={st.step_number}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">
                          Step {st.step_number}: {st.rule_label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{st.explanation}</p>
                      <div className="mt-1.5 overflow-x-auto rounded-lg bg-white px-2.5 py-1.5">
                        <MathDisplay latex={st.expression_latex} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
        </div>
      </div>
    </section>
  );
}
