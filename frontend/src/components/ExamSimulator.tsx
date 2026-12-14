import { CambridgeExam } from "./CambridgeExam";
import { MarkSchemeDrawer } from "./MarkSchemeDrawer";
import { useCallback, useEffect, useState } from "react";
import {
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileCheck2,
  RotateCcw,
  Printer,
  Plus,
  Trash2,
} from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { MathInput } from "@/engine/math/MathInput";
import { generateExamPaper, verifyMathSteps } from "@/services/casApi";
import {
  isGraded,
  recordPartialVerification,
  type ConcreteModuleId,
} from "@/engine/mastery/bktClient";
import type { PracticeProblem, VerifyStepsResponse } from "@/types/math";

interface ExamTemplate {
  id: string;
  name: string;
  boardTag: string;
  durationMinutes: number;
  description: string;
  modules: ConcreteModuleId[];
}

const EXAM_TEMPLATES: ExamTemplate[] = [
  {
    id: "wassce-elective",
    name: "WASSCE Elective Mathematics Mock",
    boardTag: "WAEC / SHS Elective",
    durationMinutes: 20,
    description:
      "6 structured questions covering Surds, Quadratics, Coordinate Geometry, Trig, Vectors & Calculus.",
    modules: [
      "module_1_indices_surds",
      "module_2_functions_algebra",
      "module_3_coordinate_geometry",
      "module_4_trigonometry",
      "module_5_vectors_matrices",
      "module_8_integral_calculus",
    ],
  },
  {
    id: "cambridge-igcse-0580",
    name: "Cambridge IGCSE Extended Mathematics (0580)",
    boardTag: "IGCSE 0580 Extended",
    durationMinutes: 20,
    description:
      "5 structured questions across Number, Algebra, Geometry, Trigonometry/Vectors & Statistics.",
    modules: [
      "igcse_1_number",
      "igcse_2_algebra",
      "igcse_3_geometry",
      "igcse_4_trig_vectors",
      "igcse_5_prob_stats",
    ],
  },
  {
    id: "cambridge-alevel",
    name: "Cambridge A-Level Full Suite (9709 P1–S2)",
    boardTag: "9709 Pure, Mech & Stats",
    durationMinutes: 25,
    description:
      "5 questions covering Pure 1, Pure 3, Mechanics (Paper 4), Statistics 1 (Paper 5) & Statistics 2 (Paper 6).",
    modules: [
      "alevel_p1_pure",
      "alevel_p3_pure",
      "alevel_m1_mechanics",
      "alevel_s1_stats",
      "alevel_s2_stats",
    ],
  },
  {
    id: "cambridge-alevel-stats",
    name: "Cambridge A-Level Probability & Statistics (S1 & S2)",
    boardTag: "9709 Papers 5 & 6",
    durationMinutes: 20,
    description:
      "6 focused questions across Combinatorics, Binomial, Geometric, Poisson, Linear Combinations & PDFs.",
    modules: [
      "alevel_s1_stats",
      "alevel_s1_stats",
      "alevel_s1_stats",
      "alevel_s2_stats",
      "alevel_s2_stats",
      "alevel_s2_stats",
    ],
  },
  {
    id: "ap-calculus",
    name: "AP Calculus AB / BC Readiness",
    boardTag: "College Board AP",
    durationMinutes: 15,
    description:
      "6 focused calculus and precalculus problems testing Chain Rule, Trig Identities & Integrals.",
    modules: [
      "module_2_functions_algebra",
      "module_4_trigonometry",
      "module_7_differential_calculus",
      "module_7_differential_calculus",
      "module_8_integral_calculus",
      "module_8_integral_calculus",
    ],
  },
  {
    id: "uni-stem-placement",
    name: "University STEM Placement Diagnostic",
    boardTag: "Linear Algebra & Calc Prep",
    durationMinutes: 25,
    description:
      "Comprehensive 8-question diagnostic covering every pre-university foundation module (1–8).",
    modules: [
      "module_1_indices_surds",
      "module_2_functions_algebra",
      "module_3_coordinate_geometry",
      "module_4_trigonometry",
      "module_5_vectors_matrices",
      "module_6_complex_binomial",
      "module_7_differential_calculus",
      "module_8_integral_calculus",
    ],
  },
];

type ExamPhase = "select" | "active" | "grading" | "results";

interface GradedQuestionResult {
  problem: PracticeProblem;
  workingSteps: string[];
  studentLatex: string;
  stepsResult: VerifyStepsResponse;
}

function LegacyExamSimulator() {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(EXAM_TEMPLATES[0].id);
  const [phase, setPhase] = useState<ExamPhase>("select");
  const [questions, setQuestions] = useState<PracticeProblem[]>([]);
  const [workingSteps, setWorkingSteps] = useState<Record<string, string[]>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(1200);
  const [gradedResults, setGradedResults] = useState<GradedQuestionResult[]>([]);
  const [loadingExam, setLoadingExam] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedTemplate =
    EXAM_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? EXAM_TEMPLATES[0];

  const handleStartExam = async () => {
    setLoadingExam(true);
    setErrorMsg(null);
    try {
      const paper = await generateExamPaper(selectedTemplate.modules);
      const initialWorking: Record<string, string[]> = {};
      for (const q of paper) {
        initialWorking[q.id] = [""];
      }
      setQuestions(paper);
      setWorkingSteps(initialWorking);
      setAnswers({});
      setGradedResults([]);
      setSecondsLeft(selectedTemplate.durationMinutes * 60);
      setPhase("active");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate exam paper.");
    } finally {
      setLoadingExam(false);
    }
  };

  const updateWorkingLine = (questionId: string, lineIndex: number, value: string) => {
    setWorkingSteps((prev) => {
      const existing = [...(prev[questionId] ?? [""])];
      existing[lineIndex] = value;
      return { ...prev, [questionId]: existing };
    });
  };

  const addWorkingLine = (questionId: string) => {
    setWorkingSteps((prev) => {
      const existing = prev[questionId] ?? [""];
      if (existing.length >= 6) return prev;
      return { ...prev, [questionId]: [...existing, ""] };
    });
  };

  const removeWorkingLine = (questionId: string, lineIndex: number) => {
    setWorkingSteps((prev) => {
      const existing = prev[questionId] ?? [""];
      if (existing.length <= 1) {
        return { ...prev, [questionId]: [""] };
      }
      return {
        ...prev,
        [questionId]: existing.filter((_, idx) => idx !== lineIndex),
      };
    });
  };

  const handleSubmitExam = useCallback(async () => {
    if (phase !== "active") return;
    setPhase("grading");

    const results: GradedQuestionResult[] = [];
    for (const q of questions) {
      const cleanedSteps = (workingSteps[q.id] ?? [])
        .map((line) => line.trim())
        .filter(Boolean);
      const submitted = (answers[q.id] || "").trim();
      const markScheme = q.markScheme ?? [];
      const fallbackTotal =
        q.totalMarks ??
        (markScheme.length > 0
          ? markScheme.reduce((sum, step) => sum + step.marks, 0)
          : 1);

      let stepsResult: VerifyStepsResponse;

      if (!submitted && cleanedSteps.length === 0) {
        stepsResult = {
          earned_marks: 0,
          total_marks: fallbackTotal,
          score_ratio: 0,
          final_verification: {
            is_equivalent: false,
            feedback_type: "incorrect",
            message: "No working or final answer submitted for this question.",
          },
          step_results: markScheme.map((step) => ({
            step_index: step.step_index,
            mark_code: step.mark_code,
            marks_possible: step.marks,
            marks_awarded: 0,
            awarded: false,
            matched_latex: null,
            reason: `Criterion for ${step.mark_code} not attempted.`,
          })),
          summary_message: `0/${fallbackTotal} marks: No working or final answer submitted.`,
        };
      } else {
        try {
          stepsResult = await verifyMathSteps({
            working_steps: cleanedSteps,
            final_latex: submitted,
            target_latex: q.targetLatex,
            mark_scheme: markScheme,
            domain:
              q.moduleId === "uni_complex_analysis" || q.topicTag.includes("complex")
                ? "complex"
                : "real",
            topic_tag: q.topicTag,
            require_constant_of_integration: q.requireConstantOfIntegration ?? false,
          });
        } catch {
          stepsResult = {
            earned_marks: 0,
            total_marks: fallbackTotal,
            score_ratio: 0,
            final_verification: {
              is_equivalent: false,
              feedback_type: "indeterminate",
              message: "Verification unavailable. This question was left ungraded.",
            },
            step_results: [],
            summary_message: "Verification unavailable. This question was left ungraded.",
          };
        }
      }

      recordPartialVerification(q.moduleId, stepsResult);
      results.push({
        problem: q,
        workingSteps: cleanedSteps,
        studentLatex: submitted,
        stepsResult,
      });
    }

    setGradedResults(results);
    setPhase("results");
  }, [answers, phase, questions, workingSteps]);

  useEffect(() => {
    if (phase !== "active") return;
    if (secondsLeft <= 0) {
      handleSubmitExam();
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, secondsLeft, handleSubmitExam]);

  const formatClock = (totalSec: number): string => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  if (phase === "select") {
    return (
      <section className="scratchpad-container">
        <div className="workspace-card">
          <div className="card-header">
            <span className="module-badge">Timed Assessment &amp; Placement Simulator</span>
          </div>

          <h2 className="problem-title">Select an Exam Specification</h2>
          <p className="problem-prompt">
            Simulate timed pre-university exam conditions. Show your intermediate working lines to
            receive indicative automated method credit (not official Cambridge marking), and update
            your BKT mastery profile proportionally.
          </p>

          <div className="template-grid">
            {EXAM_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={`template-card ${tpl.id === selectedTemplateId ? "selected" : ""}`}
                onClick={() => setSelectedTemplateId(tpl.id)}
              >
                <div className="template-top">
                  <span className="board-pill">{tpl.boardTag}</span>
                  <span className="time-tag">
                    <Clock size={13} /> {tpl.durationMinutes} min
                  </span>
                </div>
                <h3>{tpl.name}</h3>
                <p>{tpl.description}</p>
              </button>
            ))}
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

          <div className="action-row" style={{ marginTop: "1.25rem" }}>
            <button
              type="button"
              className="verify-btn"
              disabled={loadingExam}
              onClick={handleStartExam}
            >
              <Play size={16} />
              {loadingExam ? "Preparing Exam Paper..." : `Start ${selectedTemplate.name}`}
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (phase === "active" || phase === "grading") {
    return (
      <section className="scratchpad-container">
        <div className="exam-sticky-bar">
          <div>
            <strong>{selectedTemplate.name}</strong>
            <span className="exam-q-count"> • {questions.length} Questions</span>
          </div>

          <div className="exam-bar-right">
            <div className={`timer-badge ${secondsLeft < 120 ? "urgent" : ""}`}>
              <Clock size={15} />
              {formatClock(secondsLeft)}
            </div>

            <button
              type="button"
              className="hint-toggle-btn kmt-no-print"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              Print Paper (PDF)
            </button>
            <button
              type="button"
              className="verify-btn"
              disabled={phase === "grading"}
              onClick={handleSubmitExam}
            >
              <FileCheck2 size={16} />
              {phase === "grading" ? "Grading Steps with SymPy..." : "Submit Paper"}
            </button>
          </div>
        </div>

        <div className="exam-questions-stack">
          {questions.map((q, idx) => {
            const qMarks =
              q.totalMarks ??
              (q.markScheme?.reduce((sum, step) => sum + step.marks, 0) || 3);
            const lines = workingSteps[q.id] ?? [""];

            return (
              <div key={q.id} className="workspace-card">
                <div className="card-header">
                  <span className="module-badge">
                    Question {idx + 1} of {questions.length} • {q.moduleLabel}
                  </span>
                  <span className="board-pill">
                    [{qMarks} {qMarks === 1 ? "Mark" : "Marks"}]
                  </span>
                </div>

                <h3 className="problem-title">{q.title}</h3>
                <p className="problem-prompt">{q.promptText}</p>

                <div className="given-expression-box">
                  <MathDisplay latex={q.promptLatex} displayMode />
                </div>

                <div style={{ marginBottom: "0.9rem" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "0.35rem",
                    }}
                  >
                    <label className="input-label" style={{ marginBottom: 0 }}>
                      Intermediate Working (Optional — earns M1 / B1 method marks):
                    </label>
                    {lines.length < 6 && (
                      <button
                        type="button"
                        className="hint-toggle-btn kmt-no-print"
                        onClick={() => addWorkingLine(q.id)}
                      >
                        <Plus size={13} />
                        Add Step
                      </button>
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {lines.map((lineVal, lineIdx) => (
                      <div
                        key={`${q.id}-step-${lineIdx}`}
                        style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}
                      >
                        <div style={{ flex: 1 }}>
                          <MathInput
                            value={lineVal}
                            onChange={(val) => updateWorkingLine(q.id, lineIdx, val)}
                          />
                        </div>
                        {lines.length > 1 && (
                          <button
                            type="button"
                            className="hint-toggle-btn kmt-no-print"
                            title="Remove working step"
                            onClick={() => removeWorkingLine(q.id, lineIdx)}
                            style={{ marginTop: "0.35rem" }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <label className="input-label">Final Answer:</label>
                <MathInput
                  value={answers[q.id] || ""}
                  onChange={(val) => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
                />
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  const graded = gradedResults.filter(
    (r) => r.stepsResult.earned_marks > 0 || isGraded(r.stepsResult.final_verification)
  );
  const totalEarnedMarks = graded.reduce((acc, r) => acc + r.stepsResult.earned_marks, 0);
  const totalPossibleMarks = graded.reduce((acc, r) => acc + r.stepsResult.total_marks, 0);
  const scorePct = Math.round(
    (totalEarnedMarks / Math.max(1, totalPossibleMarks)) * 100
  );

  return (
    <section className="scratchpad-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">Indicative automated partial-credit report</span>
          <button type="button" className="hint-toggle-btn" onClick={() => setPhase("select")}>
            <RotateCcw size={14} />
            New Exam Paper
          </button>
        </div>

        <h2 className="problem-title">{selectedTemplate.name} — Results</h2>

        <div className="score-summary-banner">
          <div className="big-score">
            {graded.length ? (
              <>
                {totalEarnedMarks} / {totalPossibleMarks} Marks <span>({scorePct}%)</span>
              </>
            ) : (
              "No graded answers"
            )}
          </div>
          <p>
            {gradedResults.length - graded.length} ungraded. Partial-credit M1/A1/B1 marks count
            proportionally toward your score and BKT mastery.
          </p>
        </div>

        <div className="marking-scheme-list">
          {gradedResults.map((item, idx) => {
            const { stepsResult } = item;
            const gradedItem =
              stepsResult.earned_marks > 0 || isGraded(stepsResult.final_verification);
            const fullMarks =
              gradedItem &&
              stepsResult.total_marks > 0 &&
              stepsResult.earned_marks === stepsResult.total_marks;
            const partialMarks =
              gradedItem && stepsResult.earned_marks > 0 && !fullMarks;

            return (
              <div
                key={item.problem.id}
                className={`marking-item ${
                  !gradedItem ? "" : fullMarks || partialMarks ? "mark-pass" : "mark-fail"
                }`}
              >
                <div className="marking-header">
                  <strong>
                    Q{idx + 1}: {item.problem.title}
                  </strong>
                  {!gradedItem ? (
                    <span className="mark-badge">Ungraded</span>
                  ) : fullMarks ? (
                    <span className="mark-badge pass">
                      <CheckCircle2 size={14} /> {stepsResult.earned_marks} /{" "}
                      {stepsResult.total_marks} Marks
                    </span>
                  ) : partialMarks ? (
                    <span
                      className="mark-badge"
                      style={{
                        background: "rgba(245, 158, 11, 0.16)",
                        color: "#fbbf24",
                        border: "1px solid rgba(245, 158, 11, 0.4)",
                      }}
                    >
                      <CheckCircle2 size={14} /> {stepsResult.earned_marks} /{" "}
                      {stepsResult.total_marks} Marks (Partial)
                    </span>
                  ) : (
                    <span className="mark-badge fail">
                      <AlertTriangle size={14} /> 0 / {stepsResult.total_marks} Marks
                    </span>
                  )}
                </div>

                <div className="marking-math-row">
                  <div>
                    <span className="readout-label">Prompt:</span>
                    <MathDisplay latex={item.problem.promptLatex} />
                  </div>
                  <div>
                    <span className="readout-label">Your Answer:</span>
                    {item.studentLatex ? (
                      <MathDisplay latex={item.studentLatex} />
                    ) : (
                      <em>(blank)</em>
                    )}
                  </div>
                  <div>
                    <span className="readout-label">Expected Target:</span>
                    <MathDisplay latex={item.problem.targetLatex} />
                  </div>
                </div>

                {item.workingSteps.length > 0 && (
                  <div style={{ marginTop: "0.6rem" }}>
                    <span className="readout-label">Your Submitted Working:</span>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.3rem",
                        marginTop: "0.25rem",
                      }}
                    >
                      {item.workingSteps.map((wStep, wIdx) => (
                        <div key={`${item.problem.id}-w-${wIdx}`}>
                          <MathDisplay latex={wStep} />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {stepsResult.step_results.length > 0 && (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "0.45rem",
                      marginTop: "0.65rem",
                    }}
                  >
                    {stepsResult.step_results.map((sr) => (
                      <span
                        key={`${item.problem.id}-sr-${sr.step_index}`}
                        title={sr.reason}
                        className={`mark-badge ${sr.awarded ? "pass" : "fail"}`}
                      >
                        {sr.awarded ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                        {sr.mark_code}: {sr.marks_awarded}/{sr.marks_possible}
                      </span>
                    ))}
                  </div>
                )}

                {!fullMarks && (
                  <p className="marking-feedback">{stepsResult.summary_message}</p>
                )}

                <MarkSchemeDrawer
                  steps={item.problem.markScheme}
                  totalMarks={item.problem.totalMarks}
                  defaultOpen={true}
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ExamSimulator() {
  const [legacy, setLegacy] = useState(false);
  function changeMode(next: boolean) {
    if (next !== legacy && window.confirm("Switch assessment mode? Any current unsaved session or report will be discarded.")) setLegacy(next);
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2" aria-label="Assessment mode">
      <button type="button" aria-pressed={!legacy} className="hint-toggle-btn" onClick={()=>changeMode(false)}>Cambridge 9709 timed practice</button>
      <button type="button" aria-pressed={legacy} className="hint-toggle-btn" onClick={()=>changeMode(true)}>Other assessments (legacy)</button>
    </div>
    {legacy ? <LegacyExamSimulator/> : <CambridgeExam/>}
  </div>;
}
