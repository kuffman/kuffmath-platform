import { MarkSchemeDrawer } from "./MarkSchemeDrawer";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  ArrowRight,
  Shuffle,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { MathInput } from "@/engine/math/MathInput";
import { generatePracticeProblem, verifyMathStep } from "@/services/casApi";
import { isGraded, recordVerification } from "@/engine/mastery/bktClient";
import type {
  DerivationLine,
  PracticeProblem,
  PreUniModuleId,
  VerifyStepResponse,
} from "@/types/math";

const MODULE_OPTIONS: Array<{ id: PreUniModuleId; label: string }> = [
  { id: "all", label: "All Pre-Uni Modules (1–8)" },
  { id: "module_1_indices_surds", label: "Module 1: Indices & Surds" },
  { id: "module_2_functions_algebra", label: "Module 2: Algebraic Functions" },
  { id: "module_3_coordinate_geometry", label: "Module 3: Coordinate Geometry" },
  { id: "module_4_trigonometry", label: "Module 4: Trigonometry" },
  { id: "module_5_vectors_matrices", label: "Module 5: Vectors & Matrices" },
  { id: "module_6_complex_binomial", label: "Module 6: Complex Numbers" },
  { id: "module_7_differential_calculus", label: "Module 7: Differential Calculus" },
  { id: "module_8_integral_calculus", label: "Module 8: Integral Calculus" },
  { id: "uni_linalg_matrices", label: "University: Linear Algebra & Eigenvalues" },
  { id: "uni_multivar_calc", label: "University: Multivariable & Partial Calculus" },
  { id: "uni_ode_systems", label: "University: Differential Equations & Vector Fields" },
  { id: "uni_fourier_pde", label: "University: Fourier Series & 1D PDEs" },
  { id: "uni_complex_analysis", label: "University: Complex Analysis & Residues" },
  { id: "igcse_1_number", label: "IGCSE (0580): Number & Proportion" },
  { id: "igcse_2_algebra", label: "IGCSE (0580): Algebra & Graphs" },
  { id: "igcse_3_geometry", label: "IGCSE (0580): Geometry & Mensuration" },
  { id: "igcse_4_trig_vectors", label: "IGCSE (0580): Trigonometry & 2D Vectors" },
  { id: "igcse_5_prob_stats", label: "IGCSE (0580): Probability & Statistics" },
  { id: "alevel_p1_pure", label: "A Level (9709): Pure Mathematics 1" },
  { id: "alevel_p3_pure", label: "A Level (9709): Pure Mathematics 2 & 3" },
  { id: "alevel_m1_mechanics", label: "A Level (9709): Mechanics (Paper 4)" },
  { id: "alevel_s1_stats", label: "A Level (9709): Statistics 1 (Paper 5)" },
  { id: "alevel_s2_stats", label: "A Level (9709): Statistics 2 (Paper 6)" },
];

const INITIAL_PROBLEM: PracticeProblem = {
  id: "starter-m7-1",
  moduleId: "module_7_differential_calculus",
  moduleLabel: "Module 7 • Differential Calculus",
  title: "Chain Rule with Trigonometric Functions",
  promptText: "Find the derivative with respect to x:",
  promptLatex: "\\frac{d}{dx}\\big[\\sin(4x)\\big]",
  initialWorkLatex: "\\frac{d}{dx}\\big[\\sin(4x)\\big]",
  targetLatex: "4\\cos(4x)",
  topicTag: "differentiation",
  requireConstantOfIntegration: false,
  hintLatex: "\\frac{d}{dx}[\\sin(kx)] = k\\cos(kx)",
};

interface StepScratchpadProps {
  initialModule?: PreUniModuleId;
}

export function StepScratchpad({ initialModule }: StepScratchpadProps) {
  const [selectedModule, setSelectedModule] = useState<PreUniModuleId>(initialModule ?? "all");
  const [activeProblem, setActiveProblem] = useState<PracticeProblem>(INITIAL_PROBLEM);
  const [derivationLines, setDerivationLines] = useState<DerivationLine[]>([]);
  const [studentLatex, setStudentLatex] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<VerifyStepResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const latestWorkingLatex =
    derivationLines.length > 0
      ? derivationLines[derivationLines.length - 1].latex
      : activeProblem.initialWorkLatex;

  const handleGenerateNew = async (modOverride?: PreUniModuleId) => {
    const modToUse = modOverride ?? selectedModule;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const nextProb = await generatePracticeProblem(modToUse);
      setActiveProblem(nextProb);
      setDerivationLines([]);
      setStudentLatex("");
      setResult(null);
      setShowHint(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate new problem.");
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (initialModule && initialModule !== "all") {
      setSelectedModule(initialModule);
      handleGenerateNew(initialModule);
    }
  }, [initialModule]);

  const handleVerify = async (mode: "intermediate" | "final") => {
    if (!studentLatex.trim()) return;
    setLoading(true);
    setResult(null);
    setErrorMsg(null);

    try {
      const response = await verifyMathStep({
        student_latex: studentLatex,
        domain: activeProblem.moduleId === "uni_complex_analysis" || activeProblem.topicTag.includes("complex") ? "complex" : "real",
        target_latex: activeProblem.targetLatex,
        previous_step_latex: latestWorkingLatex,
        topic_tag: activeProblem.topicTag,
        require_constant_of_integration: activeProblem.requireConstantOfIntegration ?? false,
        check_mode: mode,
      });

      setResult(response);

      const isPreUni = activeProblem.moduleId.startsWith("module_");
      if (mode === "final" && isPreUni) {
        recordVerification(activeProblem.moduleId, response);
      }

      if (isGraded(response) && response.is_equivalent && mode === "intermediate") {
        setDerivationLines((prev) => [
          ...prev,
          {
            stepNumber: prev.length + 1,
            latex: studentLatex,
            note: "Verified equivalent step",
          },
        ]);
        setStudentLatex("");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to verify step.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="scratchpad-container">
      <div className="generator-toolbar">
        <div className="module-filter-group">
          <label htmlFor="module-select" className="filter-label">
            Syllabus Focus:
          </label>
          <select
            id="module-select"
            className="module-select"
            value={selectedModule}
            onChange={(e) => {
              const mod = e.target.value as PreUniModuleId;
              setSelectedModule(mod);
              handleGenerateNew(mod);
            }}
          >
            {MODULE_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="new-problem-btn"
          disabled={generating}
          onClick={() => handleGenerateNew()}
        >
          <Shuffle size={15} />
          {generating ? "Generating..." : "New Random Problem"}
        </button>
      </div>

      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">{activeProblem.moduleLabel}</span>
          <button
            type="button"
            className="hint-toggle-btn"
            onClick={() => setShowHint((prev) => !prev)}
          >
            <Sparkles size={15} />
            {showHint ? "Hide Hint" : "Show Hint"}
          </button>
        </div>

        <h2 className="problem-title">{activeProblem.title}</h2>
        <p className="problem-prompt">{activeProblem.promptText}</p>

        <div className="given-expression-box">
          <MathDisplay latex={activeProblem.promptLatex} displayMode />
        </div>

        {showHint && (
          <div className="hint-box">
            <strong>Hint:</strong> <MathDisplay latex={activeProblem.hintLatex} />
          </div>
        )}

        {derivationLines.length > 0 && (
          <div className="derivation-ledger">
            <div className="ledger-header">
              <span>Verified Working Steps ({derivationLines.length})</span>
              <button
                type="button"
                className="clear-ledger-btn"
                onClick={() => setDerivationLines([])}
              >
                <Trash2 size={13} /> Clear Steps
              </button>
            </div>
            {derivationLines.map((line) => (
              <div key={line.stepNumber} className="ledger-row">
                <span className="step-tag">Step {line.stepNumber}</span>
                <MathDisplay latex={line.latex} />
                <CheckCircle2 size={16} className="ledger-check" />
              </div>
            ))}
          </div>
        )}

        <div className="input-section">
          <label className="input-label">
            {derivationLines.length > 0
              ? `Line ${derivationLines.length + 1} (Next Step or Final Answer):`
              : "Your Working Line / Final Answer:"}
          </label>
          <MathInput
            value={studentLatex}
            onChange={(val) => {
              setStudentLatex(val);
              if (result) setResult(null);
            }}
            onSubmit={() => handleVerify("final")}
          />
          <div className="raw-latex-preview">
            LaTeX: <code>{studentLatex || "(empty)"}</code>
          </div>
        </div>

        <div className="action-row" style={{ gap: "0.65rem" }}>
          <button
            type="button"
            className="secondary-step-btn"
            disabled={loading || !studentLatex.trim()}
            onClick={() => handleVerify("intermediate")}
          >
            <PlusCircle size={16} />
            Check Intermediate Step
          </button>

          <button
            type="button"
            className="verify-btn"
            disabled={loading || !studentLatex.trim()}
            onClick={() => handleVerify("final")}
          >
            {loading ? "Verifying..." : "Submit Final Answer"}
            <ArrowRight size={16} />
          </button>
        </div>

        {errorMsg && (
          <div className="feedback-banner feedback-incorrect">
            <XCircle size={20} />
            <div>
              <strong>Error</strong>
              <p>{errorMsg}</p>
            </div>
          </div>
        )}

        {result && (
          <div className={`feedback-banner feedback-${result.feedback_type}`}>
            {result.feedback_type === "correct" && <CheckCircle2 size={22} />}
            {(!isGraded(result) || result.feedback_type === "misconception") && <AlertTriangle size={22} />}
            {result.feedback_type === "incorrect" && (
              <XCircle size={22} />
            )}

            <div className="feedback-content">
              <strong>
                {!isGraded(result)
                  ? "Ungraded · mastery unchanged"
                  : result.feedback_type === "correct"
                  ? "Verified"
                  : result.feedback_type === "misconception"
                    ? "Conceptual Tip"
                    : "Check Your Step"}
              </strong>
              <p>{result.message}</p>

              {result.counterexample_latex && (
                <div className="counterexample-box">
                  <MathDisplay latex={result.counterexample_latex} displayMode />
                </div>
              )}
            </div>
          </div>
        )}
        <MarkSchemeDrawer steps={activeProblem.markScheme} totalMarks={activeProblem.totalMarks} />
      </div>
    </section>
  );
}
