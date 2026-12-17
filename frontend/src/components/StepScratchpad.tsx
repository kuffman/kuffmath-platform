import { practiceSelection, revealPracticeTarget, type PracticeMode } from "@/engine/practiceNavigation";
import { coachPlan, nextHintLevel, coachFeedback } from "@/engine/mastery/examCoach";
import { MarkSchemeDrawer } from "./MarkSchemeDrawer";
import { CambridgeProgressPanel } from "./CambridgeProgressPanel";
import { makeRecord, saveCambridgeRecord } from "@/engine/mastery/cambridgeProgress";
import { useEffect, useRef, useState } from "react";
import { PAPERS, topicsForPaper } from "@/curriculum/cambridge-9709/curriculum";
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
import { generatePracticeProblem, verifyMathStep, canUseCambridgeProgress } from "@/services/casApi";
import { isGraded, recordVerification } from "@/engine/mastery/bktClient";
import type {
  DerivationLine,
  PracticeProblem,
  PreUniModuleId,
  PracticeDifficulty,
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
  { id: "alevel_p3_pure", label: "A Level (9709): Pure Mathematics 3" },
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
  initialTopic?: string;
  practiceMode?: PracticeMode;
}

export function StepScratchpad({ initialModule, initialTopic, practiceMode = "all" }: StepScratchpadProps) {
  const entry = practiceSelection(practiceMode, initialModule, initialTopic);
  const [selectedModule, setSelectedModule] = useState<PreUniModuleId>(entry.module);
  const [activeProblem, setActiveProblem] = useState<PracticeProblem>(INITIAL_PROBLEM);
  const [selectedTopic, setSelectedTopic] = useState(entry.topic);
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>("standard");
  const [showSolution, setShowSolution] = useState(false);
  const [ready, setReady] = useState(entry.module === "all");
  const requestVersion = useRef(0);
  const questionControls = useRef<HTMLDivElement>(null);
  const usedHelp = useRef(false);
  const firstGraded = useRef(false);
  const [progressNotice, setProgressNotice] = useState("");
  const [progressVersion, setProgressVersion] = useState(0);
  const selectedPaper = PAPERS.find(p => p.module === selectedModule);
  const availableTopics = selectedPaper ? topicsForPaper(selectedPaper.id) : [];
  const targeted = Boolean(activeProblem.syllabusTopicId);
  const [derivationLines, setDerivationLines] = useState<DerivationLine[]>([]);
  const [studentLatex, setStudentLatex] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const plan = coachPlan(activeProblem.syllabusTopicId);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<VerifyStepResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const latestWorkingLatex =
    derivationLines.length > 0
      ? derivationLines[derivationLines.length - 1].latex
      : activeProblem.initialWorkLatex;

  const handleGenerateNew = async (
    modToUse: PreUniModuleId = selectedModule,
    topicToUse: string = selectedTopic,
    levelToUse: PracticeDifficulty = difficulty,
  ) => {
    const version = ++requestVersion.current;
    usedHelp.current = false;
    firstGraded.current = false;
    setProgressNotice("");
    const paper = PAPERS.find(p => p.module === modToUse);
    setGenerating(true);
    setReady(false);
    setResult(null);
    setErrorMsg(null);
    setShowHint(false);
    setHintLevel(0);
    setShowSolution(false);
    setDerivationLines([]);
    setStudentLatex("");
    try {
      const nextProb = await generatePracticeProblem(modToUse, paper ? { topicId: topicToUse, difficulty: levelToUse } : {});
      if (version !== requestVersion.current) return;
      if (paper && (!nextProb.syllabusTopicId || nextProb.practiceDifficulty !== levelToUse ||
        !topicsForPaper(paper.id).some(t => t.id === nextProb.syllabusTopicId) ||
        (topicToUse !== "mixed" && nextProb.syllabusTopicId !== topicToUse))) {
        throw new Error("The calculation service returned a question outside the requested selection. Restart the updated backend.");
      }
      setActiveProblem(nextProb);
      setReady(true);
    } catch (err) {
      if (version === requestVersion.current) setErrorMsg(err instanceof Error ? err.message : "Could not generate new problem.");
    } finally {
      if (version === requestVersion.current) setGenerating(false);
    }
  };

  useEffect(() => {
    const next = practiceSelection(practiceMode, initialModule, initialTopic);
    if (next.module !== "all") {
      setSelectedModule(next.module);
      setSelectedTopic(next.topic);
      handleGenerateNew(next.module, next.topic);
    }
    return () => { requestVersion.current++; };
  }, [initialModule, initialTopic, practiceMode]);

  const handleVerify = async (mode: "intermediate" | "final") => {
    if (!ready || generating || loading || !studentLatex.trim() || (targeted && mode === "intermediate")) return;
    const version = requestVersion.current;
    const assistedAtSubmit = usedHelp.current;
    setLoading(true);
    setResult(null);
    setErrorMsg(null);

    try {
      const response = await verifyMathStep({
        student_latex: studentLatex,
        domain: !targeted && (activeProblem.moduleId === "uni_complex_analysis" || activeProblem.topicTag.includes("complex")) ? "complex" : "real",
        target_latex: activeProblem.targetLatex,
        previous_step_latex: targeted ? undefined : latestWorkingLatex,
        topic_tag: activeProblem.topicTag,
        require_constant_of_integration: activeProblem.requireConstantOfIntegration ?? false,
        check_mode: mode,
      });

      if (version !== requestVersion.current) return;
      setResult(response);

      if (canUseCambridgeProgress() && targeted && mode === "final" && !firstGraded.current) {
        const record = makeRecord(activeProblem, response, assistedAtSubmit);
        if (record) {
          firstGraded.current = true;
          try {
            const saved = saveCambridgeRecord(record);
            setProgressNotice(saved ? (record.assisted ? "Assisted practice recorded separately." : "Independent first graded answer recorded.") : "This question was already recorded; accuracy unchanged.");
            setProgressVersion(v => v + 1);
          } catch {
            setProgressNotice("Could not save practice history. Your answer verification is unaffected.");
          }
        } else {
          setProgressNotice("No graded practice record added.");
        }
      }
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
      if (version === requestVersion.current) setErrorMsg(err instanceof Error ? err.message : "Failed to verify step.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="scratchpad-container min-w-0">
      {practiceMode === "cambridge" && <section aria-labelledby="bank-title" className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-sky-800">Cambridge Mathematics 9709</p>
        <h2 id="bank-title" className="mt-1 text-xl font-bold">Question Banks</h2>
        <p className="mt-1 text-sm text-slate-600">Choose a paper, topic and difficulty. Attempt independently before using the coach.</p>
        <div role="group" aria-label="Choose Cambridge paper" className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {PAPERS.map(p => <button key={p.id} type="button" aria-pressed={selectedModule === p.module} disabled={generating || loading} onClick={() => { if (selectedModule === p.module) return; setSelectedModule(p.module); setSelectedTopic("mixed"); handleGenerateNew(p.module, "mixed"); }} className={`min-h-16 min-w-0 rounded-xl border p-3 text-left focus-visible:outline-2 focus-visible:outline-sky-600 disabled:opacity-60 ${selectedModule === p.module ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-600"}`}><span className="block text-xs font-semibold">Paper {p.id}</span><span className="mt-1 block text-sm font-bold">{p.title}</span></button>)}
        </div>
      </section>}
      {practiceMode === "legacy" && <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4"><h2 className="text-xl font-bold">Other Practice</h2><p className="mt-1 text-sm text-slate-600">Pre-university, IGCSE, Statistics 2 and university modules. For the four Cambridge Academy papers, use Question Banks.</p></div>}
      <div ref={questionControls} tabIndex={-1} role="group" aria-label="Question selection" className="generator-toolbar">
        {practiceMode !== "cambridge" && <div className="module-filter-group min-w-0 max-w-full flex-wrap">
          <label htmlFor="module-select" className="filter-label">
            Syllabus Focus:
          </label>
          <select
            id="module-select"
            className="module-select min-w-0 max-w-full"
            value={selectedModule}
            disabled={generating || loading}
            onChange={(e) => {
              const mod = e.target.value as PreUniModuleId;
              setSelectedModule(mod);
              setSelectedTopic("mixed");
              handleGenerateNew(mod, "mixed");
            }}
          >
            {MODULE_OPTIONS.filter(m => practiceMode !== "legacy" || practiceSelection("legacy", m.id).module === m.id).map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>}

        {selectedPaper && <>
          <div className="module-filter-group min-w-0 max-w-full flex-wrap">
            <label htmlFor="topic-select" className="filter-label">Syllabus topic</label>
            <select id="topic-select" className="module-select min-w-0 max-w-full" value={selectedTopic} disabled={generating || loading}
              onChange={e => { const id = e.target.value; setSelectedTopic(id); handleGenerateNew(selectedModule, id); }}>
              <option value="mixed">Mixed topics (selected paper)</option>
              {availableTopics.map(t => <option key={t.id} value={t.id}>{t.id} {t.title}</option>)}
            </select>
          </div>
          <div className="module-filter-group min-w-0 max-w-full flex-wrap">
            <label htmlFor="difficulty-select" className="filter-label">Practice difficulty</label>
            <select id="difficulty-select" className="module-select min-w-0 max-w-full" value={difficulty} disabled={generating || loading}
              onChange={e => { const level = e.target.value as PracticeDifficulty; setDifficulty(level); handleGenerateNew(selectedModule, selectedTopic, level); }}>
              <option value="foundation">Foundation</option><option value="standard">Standard</option>
              <option value="exam">Exam practice</option><option value="challenge">Challenge</option>
            </select>
          </div>
        </>}
        <button
          type="button"
          className="new-problem-btn"
          disabled={generating || loading}
          onClick={() => handleGenerateNew()}
        >
          <Shuffle size={15} />
          {generating ? "Generating..." : "New Random Problem"}
        </button>
      </div>

      {!ready ? <div className="workspace-card" role="status"><p>{generating ? "Generating your question…" : errorMsg || "Select New Random Problem to continue."}</p></div> : <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">{activeProblem.moduleLabel}{targeted ? ` · ${activeProblem.syllabusTopicId} · ${activeProblem.practiceDifficulty}` : ""}</span>
          <button
            type="button"
            className="hint-toggle-btn"
            disabled={loading || generating}
            aria-expanded={showHint}
            onClick={() => { if (!showHint) { usedHelp.current = true; if (hintLevel === 0) setHintLevel(1); } setShowHint((prev) => !prev); }}
          >
            <Sparkles size={15} />
            {showHint ? "Hide Hint" : plan ? "Reveal coaching hint" : "Show Hint"}
          </button>
        </div>

        <h2 className="problem-title">{activeProblem.title}</h2>
        <p className="problem-prompt">{activeProblem.promptText}</p>

        <div className="given-expression-box">
          <MathDisplay latex={activeProblem.promptLatex} displayMode />
        </div>

        {plan && <p className="mt-2 text-sm text-slate-600">Examination coach: attempt the question on paper first. Progressive hints and the worked solution count as assistance when revealed before your first graded answer.</p>}
        {showHint && (plan ? (
          <section className="hint-box space-y-2" aria-label="Progressive examination coaching">
            <p className="text-sm font-semibold">Guided hints · {hintLevel}/3</p>
            <p><strong>1. Plan:</strong> {plan[0]}</p>
            {hintLevel >= 2 && <p><strong>2. Choose a method:</strong> {plan[1]}</p>}
            {hintLevel >= 3 && <><p><strong>3. Question-specific hint:</strong> {activeProblem.hintText || <MathDisplay latex={activeProblem.hintLatex} />}</p><p><strong>Check:</strong> {plan[2]}</p></>}
            {hintLevel < 3 && <button type="button" className="hint-toggle-btn" disabled={loading || generating} onClick={() => { usedHelp.current = true; setHintLevel(nextHintLevel(hintLevel)); }}>Reveal next hint ({hintLevel + 1}/3)</button>}
            <p className="text-xs">Hints are guidance, not assessed method marks. Try the next step yourself.</p>
          </section>
        ) : (
          <div className="hint-box"><strong>Hint:</strong> {activeProblem.hintText || <MathDisplay latex={activeProblem.hintLatex} />}</div>
        ))}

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

        {targeted && <p className="problem-prompt">Original practice question. Show working on paper; enter an exact scalar answer{activeProblem.answerUnit ? ` in ${activeProblem.answerUnit} (without units in the answer field)` : ""}. CAS feedback checks only the final expression. The worked marking below is for self-assessment, not official Cambridge marking.</p>}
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
          {!targeted && <button
            type="button"
            className="secondary-step-btn"
            disabled={loading || !ready || !studentLatex.trim() || targeted}
            onClick={() => handleVerify("intermediate")}
          >
            <PlusCircle size={16} />
            Check Intermediate Step
          </button>}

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
              {plan && <p className="mt-2 text-sm"><strong>Coach:</strong> {coachFeedback(result)}</p>}

              {result.counterexample_latex && (
                <div className="counterexample-box">
                  <MathDisplay latex={result.counterexample_latex} displayMode />
                </div>
              )}
            </div>
          </div>
        )}
        {targeted && progressNotice && <p className="mt-2 text-sm text-slate-700" role="status">{progressNotice}</p>}
        {targeted ? <section className="mt-4 rounded-xl border border-slate-200 p-4 space-y-3">
          <button type="button" className="hint-toggle-btn" disabled={loading || generating} aria-expanded={showSolution} onClick={() => { if (!showSolution) usedHelp.current = true; setShowSolution(v => !v); }}>{showSolution ? "Hide worked solution" : "Reveal worked solution and marking guide"}</button>
          {showSolution && <>
            <p className="text-sm">Indicative self-check · {activeProblem.totalMarks} marks. Equivalent valid methods may earn credit; no automatic method marks.</p>
            <ol className="space-y-3">{activeProblem.markScheme?.map(step => <li key={step.step_index}><p>{step.mark_code} ({step.marks}) · {step.criterion}</p><MathDisplay latex={step.working_latex} displayMode /></li>)}</ol>
            <p>Exact answer{activeProblem.answerUnit ? ` (${activeProblem.answerUnit})` : ""}:</p><MathDisplay latex={activeProblem.targetLatex} displayMode />
          </>}
        </section> : <MarkSchemeDrawer steps={activeProblem.markScheme} totalMarks={activeProblem.totalMarks} />}
      </div>}
      {practiceMode !== "legacy" && canUseCambridgeProgress() && <details className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
        <summary className="cursor-pointer font-semibold">Mistake tracker &amp; targeted revision</summary>
        <CambridgeProgressPanel key={progressVersion} practiceBusy={generating || loading} onPractice={(mod,topic,level) => {
          if (generating || loading) return;
          setSelectedModule(mod); setSelectedTopic(topic); setDifficulty(level);
          void handleGenerateNew(mod,topic,level);
          revealPracticeTarget(questionControls.current);
        }} />
      </details>}
    </section>
  );
}
