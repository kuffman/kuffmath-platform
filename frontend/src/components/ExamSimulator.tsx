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
} from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { MathInput } from "@/engine/math/MathInput";
import { generateExamPaper, verifyMathStep } from "@/services/casApi";
import { isGraded, recordVerification, type ConcreteModuleId } from "@/engine/mastery/bktClient";
import type { PracticeProblem, VerifyStepResponse } from "@/types/math";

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
    description: "6 structured questions covering Surds, Quadratics, Coordinate Geometry, Trig, Vectors & Calculus.",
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
    description: "5 structured questions across Number, Algebra, Geometry, Trigonometry/Vectors & Statistics.",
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
    description: "5 questions covering Pure 1, Pure 3, Mechanics (Paper 4), Statistics 1 (Paper 5) & Statistics 2 (Paper 6).",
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
    description: "6 focused questions across Combinatorics, Binomial, Geometric, Poisson, Linear Combinations & PDFs.",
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
    description: "6 focused calculus and precalculus problems testing Chain Rule, Trig Identities & Integrals.",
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
    description: "Comprehensive 8-question diagnostic covering every pre-university foundation module (1–8).",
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
  studentLatex: string;
  verification: VerifyStepResponse;
}

export function ExamSimulator() {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(EXAM_TEMPLATES[0].id);
  const [phase, setPhase] = useState<ExamPhase>("select");
  const [questions, setQuestions] = useState<PracticeProblem[]>([]);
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
      setQuestions(paper);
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

  const handleSubmitExam = useCallback(async () => {
    if (phase !== "active") return;
    setPhase("grading");

    const results: GradedQuestionResult[] = [];
    for (const q of questions) {
      const submitted = (answers[q.id] || "").trim();
      let verification: VerifyStepResponse;

      if (!submitted) {
        verification = {
          is_equivalent: false,
          feedback_type: "incorrect",
          message: "No answer submitted for this question.",
        };
      } else {
        try {
          verification = await verifyMathStep({
            student_latex: submitted,
            domain: q.moduleId === "uni_complex_analysis" || q.topicTag.includes("complex") ? "complex" : "real",
            target_latex: q.targetLatex,
            previous_step_latex: q.initialWorkLatex,
            topic_tag: q.topicTag,
            require_constant_of_integration: q.requireConstantOfIntegration ?? false,
            check_mode: "final",
          });
        } catch {
          verification = {
            is_equivalent: false,
            feedback_type: "indeterminate",
            message: "Verification unavailable. This question was left ungraded.",
          };
        }
      }

      recordVerification(q.moduleId, verification);
      results.push({
        problem: q,
        studentLatex: submitted,
        verification,
      });
    }

    setGradedResults(results);
    setPhase("results");
  }, [answers, phase, questions]);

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
            Simulate timed pre-university exam conditions. Upon submission, SymPy grades every answer
            symbolically, generates an itemized marking scheme, and updates your BKT mastery profile.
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
              {phase === "grading" ? "Grading with SymPy..." : "Submit Paper"}
            </button>
          </div>
        </div>

        <div className="exam-questions-stack">
          {questions.map((q, idx) => (
            <div key={q.id} className="workspace-card">
              <div className="card-header">
                <span className="module-badge">
                  Question {idx + 1} of {questions.length} • {q.moduleLabel}
                </span>
              </div>

              <h3 className="problem-title">{q.title}</h3>
              <p className="problem-prompt">{q.promptText}</p>

              <div className="given-expression-box">
                <MathDisplay latex={q.promptLatex} displayMode />
              </div>

              <label className="input-label">Final Answer:</label>
              <MathInput
                value={answers[q.id] || ""}
                onChange={(val) => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  const graded = gradedResults.filter((r) => isGraded(r.verification));
  const scoreCount = graded.filter((r) => r.verification.is_equivalent).length;
  const scorePct = Math.round((scoreCount / Math.max(1, graded.length)) * 100);

  return (
    <section className="scratchpad-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">Official SymPy Marking Report</span>
          <button type="button" className="hint-toggle-btn" onClick={() => setPhase("select")}>
            <RotateCcw size={14} />
            New Exam Paper
          </button>
        </div>

        <h2 className="problem-title">{selectedTemplate.name} — Results</h2>

        <div className="score-summary-banner">
          <div className="big-score">
            {graded.length ? <>{scoreCount} / {graded.length} <span>({scorePct}%)</span></> : "No graded answers"}
          </div>
          <p>
            {gradedResults.length - graded.length} ungraded. Only graded answers count toward the score and mastery.
          </p>
        </div>

        <div className="marking-scheme-list">
          {gradedResults.map((item, idx) => {
            const gradedItem = isGraded(item.verification);
            const passed = gradedItem && item.verification.is_equivalent;
            return (
              <div
                key={item.problem.id}
                className={`marking-item ${!gradedItem ? "" : passed ? "mark-pass" : "mark-fail"}`}
              >
                <div className="marking-header">
                  <strong>
                    Q{idx + 1}: {item.problem.title}
                  </strong>
                  {!gradedItem ? <span className="mark-badge">Ungraded</span> : passed ? (
                    <span className="mark-badge pass">
                      <CheckCircle2 size={14} /> 1 / 1 Mark
                    </span>
                  ) : (
                    <span className="mark-badge fail">
                      <AlertTriangle size={14} /> 0 / 1 Mark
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

                {!passed && (
                  <p className="marking-feedback">{item.verification.message}</p>
                )}
                <MarkSchemeDrawer steps={item.problem.markScheme} totalMarks={item.problem.totalMarks} defaultOpen={true} />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
