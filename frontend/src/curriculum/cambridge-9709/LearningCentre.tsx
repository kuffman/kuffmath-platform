import { useState, type ReactNode } from "react";
import { BookOpen, ArrowLeft, CheckCircle2, Compass } from "lucide-react";
import { CURRICULUM_SOURCE, PAPERS, topicsForPaper, type PaperId } from "./curriculum";
import { PURE1, type DetailedLesson } from "./pure1";
import { MECHANICS } from "./mechanics";
import { STATISTICS1 } from "./statistics1";
import { PURE3 } from "./pure3";
import type { PreUniModuleId } from "@/types/math";
import type { ActiveLab } from "@/App";
import { MathDisplay } from "@/engine/math/MathDisplay";

interface Props {
  initialPaper: PaperId;
  casOnline: boolean;
  onPractice: (module: PreUniModuleId, topic?: string) => void;
  onDashboard: () => void;
  onOpenLab?: (labId: ActiveLab) => void;
}

const TOPIC_TO_LAB: Record<string, { labId: ActiveLab; label: string; description: string }> = {
  "1.1": { labId: "module2_functions", label: "Functions & Quadratics Lab (2D)", description: "Explore vertex shifts, stretches, and turning points interactively." },
  "1.2": { labId: "module2_functions", label: "Function Transformations Lab (2D)", description: "Visualise translations, stretches, reflections, and inverses." },
  "1.3": { labId: "module2_functions", label: "Coordinate Geometry & Curves Lab", description: "Inspect intercepts, gradients, and curve geometry live." },
  "1.4": { labId: "module4_trig", label: "Unit Circle & Radians Lab (2D)", description: "Sweep angle θ in radians and compare arc length with trig projections." },
  "1.5": { labId: "module4_trig", label: "Trigonometry & Unit Circle Lab", description: "Animate sin(θ), cos(θ), and tan(θ) across all four quadrants." },
  "1.6": { labId: "module2_functions", label: "Functions & Growth Explorer", description: "Compare polynomial and power-series behaviour visually." },
  "1.7": { labId: "module7_calculus", label: "Derivatives & Tangents Lab (2D)", description: "Shrink Δx to watch the secant converge to the exact tangent gradient." },
  "1.8": { labId: "alevel_p1_p3_integration", label: "Integration & 3D Volumes Lab", description: "Explore definite integrals, signed area, and 3D volumes of revolution." },
  "3.1": { labId: "module2_functions", label: "Algebra & Modulus Graphs Lab", description: "Visualise transformations and polynomial behaviour." },
  "3.2": { labId: "module2_functions", label: "Exponentials & Logarithms Lab", description: "Compare exponential growth and logarithmic curves." },
  "3.3": { labId: "module4_trig", label: "Trigonometry & Identities Lab", description: "Sweep compound angles and sec/cosec/cot behaviour on the unit circle." },
  "3.4": { labId: "module7_calculus", label: "Differentiation Lab (2D)", description: "Inspect gradients, stationary points, and derivative curves." },
  "3.5": { labId: "alevel_p1_p3_integration", label: "Integration & Trapezium Rule Lab", description: "Compare Trapezium Rule accuracy against exact definite integrals." },
  "3.6": { labId: "module7_calculus", label: "Numerical & Gradient Explorer", description: "Inspect roots and local linear tangent approximations." },
  "3.7": { labId: "alevel_p3_vectors_argand", label: "3D Vector Lines Lab (3D)", description: "Orbit two 3D lines to test parallel, intersecting, and skew geometry." },
  "3.8": { labId: "uni_ode_2d", label: "Differential Equations & Slope Fields", description: "Trace solution curves through live first-order direction fields." },
  "3.9": { labId: "alevel_p3_vectors_argand", label: "Complex Argand Loci Lab (2D)", description: "Explore circles, perpendicular bisectors, half-lines, and shaded loci." },
  "4.1": { labId: "alevel_m1_mechanics", label: "Mechanics Virtual Bench (Forces)", description: "Simulate inclined planes, friction, and equilibrium at 60 fps." },
  "4.2": { labId: "alevel_m1_mechanics", label: "Mechanics Virtual Bench (Kinematics)", description: "Animate 1D motion and projectiles with live v–t and s–t graphs." },
  "4.3": { labId: "alevel_m1_mechanics", label: "Mechanics Virtual Bench (Collisions)", description: "Run 1D momentum & impulse collisions with live kinetic energy tracking." },
  "4.4": { labId: "alevel_m1_mechanics", label: "Mechanics Virtual Bench (Pulleys)", description: "Animate connected particles on slopes and pulleys with tension vectors." },
  "4.5": { labId: "alevel_m1_mechanics", label: "Mechanics Virtual Bench (Energy & Power)", description: "Track live KE, GPE, and thermal work bars along an inclined track." },
  "5.1": { labId: "alevel_s1_stats", label: "Statistics Lab (Boxplots & Outliers)", description: "Plot live Box-and-Whisker charts, histograms, IQR, and Tukey outliers." },
  "5.2": { labId: "alevel_s1_stats", label: "Statistics Lab (Bayes Probability Tree)", description: "Explore conditional probability trees and Bayes' theorem interactively." },
  "5.3": { labId: "alevel_s1_stats", label: "Statistics Lab (Permutations & Combinations)", description: "Compare nPr and nCr with live factorial breakdowns." },
  "5.4": { labId: "alevel_s1_stats", label: "Statistics Lab (Binomial & Geometric)", description: "Visualise discrete PMFs and test the np > 5 Normal approximation." },
  "5.5": { labId: "alevel_s1_stats", label: "Statistics Lab (Normal & Inverse Normal)", description: "Shade N(μ, σ²) probabilities, z-scores, and continuity corrections." },
};

function unicodeMathToLatex(raw: string): string {
  return raw
    .replace(/−/g, "-")
    .replace(/×/g, "\\times ")
    .replace(/÷/g, "\\div ")
    .replace(/±/g, "\\pm ")
    .replace(/≠/g, "\\neq ")
    .replace(/≤/g, "\\le ")
    .replace(/≥/g, "\\ge ")
    .replace(/⇔/g, "\\iff ")
    .replace(/⇒/g, "\\implies ")
    .replace(/→|->/g, "\\to ")
    .replace(/∞/g, "\\infty ")
    .replace(/π/g, "\\pi ")
    .replace(/θ/g, "\\theta ")
    .replace(/Δ/g, "\\Delta ")
    .replace(/Φ/g, "\\Phi ")
    .replace(/σ/g, "\\sigma ")
    .replace(/μ/g, "\\mu ")
    .replace(/λ/g, "\\lambda ")
    .replace(/∫/g, "\\int ")
    .replace(/Σ/g, "\\sum ")
    .replace(/·/g, "\\cdot ")
    .replace(/…/g, "\\dots ")
    .replace(/√\(([^)]+)\)/g, "\\sqrt{$1}")
    .replace(/√([A-Za-z0-9Δ]+)/g, "\\sqrt{$1}")
    .replace(/\^\(([^)]+)\)/g, "^{$1}")
    .replace(/_\(([^)]+)\)/g, "_{$1}")
    .replace(/_([A-Za-z0-9]{2,})/g, "_{\\text{$1}}")
    .replace(/⁻¹/g, "^{-1}")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/⁴/g, "^4")
    .replace(/ⁿ/g, "^n")
    .replace(/ₙ₊₁/g, "_{n+1}")
    .replace(/ₙ/g, "_n")
    .replace(/ᵣ/g, "_r")
    .replace(/₀/g, "_0")
    .replace(/₁/g, "_1")
    .replace(/₂/g, "_2")
    .replace(/\bnCr\b/g, "{^nC_r}")
    .replace(/\bnPr\b/g, "{^nP_r}")
    .replace(/\b(arctan|arcsin|arccos|cosec|sec|cot|sin|cos|tan|ln|log)\b/g, "\\operatorname{$1}");
}

function SymbolicMathText({ text }: { text: string }) {
  const normalized = text.replace(/<->|<=>/g, "⇌").replace(/->/g, "→");
  const tokenRe = /\^\(([^)]+)\)|\^([A-Za-z0-9+\-−]+)|_\(([^)]+)\)|_([A-Za-z0-9½,]+)|\bnCr\b|\bnPr\b/g;
  const parts: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = tokenRe.exec(normalized)) !== null) {
    if (m.index > last) parts.push(normalized.slice(last, m.index));
    if (m[0] === "nCr") {
      parts.push(<span key={key++}><sup>n</sup>C<sub>r</sub></span>);
    } else if (m[0] === "nPr") {
      parts.push(<span key={key++}><sup>n</sup>P<sub>r</sub></span>);
    } else if (m[1] !== undefined || m[2] !== undefined) {
      parts.push(<sup key={key++}><SymbolicMathText text={m[1] !== undefined ? m[1] : m[2]} /></sup>);
    } else {
      parts.push(<sub key={key++}>{m[3] !== undefined ? m[3] : m[4]}</sub>);
    }
    last = tokenRe.lastIndex;
  }
  if (last < normalized.length) parts.push(normalized.slice(last));
  return <>{parts}</>;
}

function FormulaLine({ text }: { text: string }) {
  // Split leading English descriptor before a colon (e.g. "Vertex form: ...") so prose stays crisp sans-serif
  const colonIdx = text.indexOf(":");
  const hasProsePrefix = colonIdx > 0 && colonIdx < 36 && /^[A-Za-z0-9\s\-–/(),]+$/.test(text.slice(0, colonIdx));
  const prefix = hasProsePrefix ? text.slice(0, colonIdx + 1) : "";
  const rest = (hasProsePrefix ? text.slice(colonIdx + 1) : text).trim();

  // Split optional trailing English condition (e.g. " for |u|<1", ", with p(x)≥0", ", including A=0")
  const condMatch = rest.match(/^(.*?)(,?\s+(?:for|where|with|including)\s+.*)$/i);
  const body = (condMatch ? condMatch[1] : rest).trim();
  const suffix = condMatch ? condMatch[2] : "";

  const wordCount = (body.match(/[A-Za-z]{4,}/g) || []).length;
  const looksLikeEquation = /[=<>≤≥≠∫Σ√±^²³_]/.test(body) && wordCount <= 5;
  if (!looksLikeEquation) {
    return <SymbolicMathText text={text} />;
  }
  const cleanBody = body.replace(/\.$/, "");
  return (
    <span className="inline-flex flex-wrap items-baseline gap-1.5">
      {prefix && <span className="font-semibold text-slate-800"><SymbolicMathText text={prefix} /></span>}
      <MathDisplay latex={unicodeMathToLatex(cleanBody)} />
      {suffix && <span className="text-sm text-slate-700"><SymbolicMathText text={suffix} /></span>}
    </span>
  );
}

export function LearningCentre({ initialPaper, casOnline, onPractice, onDashboard, onOpenLab }: Props) {
  const [paperId, setPaperId] = useState<PaperId>(initialPaper);
  const [topicId, setTopicId] = useState<string>(topicsForPaper(initialPaper)[0].id);
  const [showSolution, setShowSolution] = useState(false);
  const paper = PAPERS.find(p => p.id === paperId)!;
  const topics = topicsForPaper(paperId);
  const topic = topics.find(t => t.id === topicId) ?? topics[0];
  const detailed = PURE3[topic.id] ?? STATISTICS1[topic.id] ?? MECHANICS[topic.id] ?? PURE1[topic.id];
  const linkedLab = TOPIC_TO_LAB[topic.id];
  const choosePaper = (id: PaperId) => {
    setPaperId(id);
    setTopicId(topicsForPaper(id)[0].id);
    setShowSolution(false);
  };
  return (
    <section aria-labelledby="learning-title" className="space-y-4">
      <button type="button" onClick={onDashboard} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-slate-700 hover:bg-slate-200"><ArrowLeft size={17} aria-hidden="true" /> Dashboard</button>
      <div className="rounded-2xl bg-slate-900 p-5 text-white sm:p-7">
        <p className="text-sm text-sky-200">Cambridge Mathematics 9709 · 2026–2027 · Version 5</p>
        <h2 id="learning-title" className="mt-2 text-2xl font-bold">Learning Centre</h2>
        <p className="mt-2 text-sm text-slate-200">Explore the syllabus, understand the ideas, launch interactive visual labs, then practise independently.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="Choose paper">
        {PAPERS.map(p => <button key={p.id} type="button" aria-pressed={paperId === p.id} onClick={() => choosePaper(p.id)} className={`min-h-20 rounded-xl border p-3 text-left focus-visible:outline-2 focus-visible:outline-sky-600 ${paperId === p.id ? "border-sky-700 bg-sky-50 text-sky-950" : "border-slate-200 bg-white"}`}><span className="block text-xs font-semibold">Paper {p.id}</span><span className="block font-semibold">{p.title}</span></button>)}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="font-bold">{paper.title}</h3>
        <p className="mt-1 text-sm text-slate-600">{paper.marks} marks · {paper.minutes} minutes · {paper.questions} structured questions · {paper.weight}% of A Level</p>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(220px,300px)_minmax(0,1fr)]">
        <nav aria-label="Syllabus topics" className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="px-2 text-sm font-bold">Syllabus topics ({topics.length})</h3>
          {topics.map(t => <button key={t.id} type="button" aria-pressed={t.id === topic.id} onClick={() => { setTopicId(t.id); setShowSolution(false); }} className={`flex min-h-11 w-full items-start gap-2 rounded-lg p-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-sky-600 ${t.id === topic.id ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}><BookOpen size={16} className="mt-0.5 shrink-0" aria-hidden="true" /><span>{t.id} {t.title}</span></button>)}
        </nav>
        <article className="min-w-0 space-y-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
          <div><p className="text-xs font-semibold text-sky-800">Section {topic.id} · syllabus p. {topic.page}</p><h3 className="mt-1 text-2xl font-bold">{topic.title}</h3><p className="mt-2 text-sm text-slate-600">{detailed ? "Expanded lesson · Original instructional content with KaTeX formula rendering." : "Starter lesson · Full objective-level teaching and assessment are still in development."}</p></div>
          {linkedLab && onOpenLab && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/80 p-4">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900">
                  <Compass size={14} aria-hidden="true" /> Interactive Visual Lab Available
                </p>
                <h4 className="mt-0.5 text-sm font-bold text-slate-900">{linkedLab.label}</h4>
                <p className="text-xs text-slate-700">{linkedLab.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenLab(linkedLab.labId)}
                className="min-h-10 shrink-0 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800"
              >
                Open Visual Lab →
              </button>
            </section>
          )}
          <section><h4 className="mb-2 font-bold">Learning objectives</h4><ul className="space-y-2 text-sm text-slate-700">{topic.objectives.map(o => <li key={o} className="flex gap-2"><CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-sky-700" /><span><SymbolicMathText text={o} /></span></li>)}</ul></section>
          {detailed ? <ExpandedLesson key={topic.id} lesson={detailed} /> : <>
          <section><h4 className="mb-2 font-bold">Understand the concept</h4><p className="leading-relaxed text-slate-700"><SymbolicMathText text={topic.note} /></p></section>
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4"><h4 className="font-bold">Worked example</h4><p className="mt-2 whitespace-pre-wrap text-slate-800"><SymbolicMathText text={topic.example} /></p><button type="button" aria-expanded={showSolution} onClick={() => setShowSolution(v => !v)} className="mt-3 min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold">{showSolution ? "Hide solution" : "Reveal worked solution"}</button>{showSolution && <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-700">{topic.steps.map((s,i) => <li key={i}><SymbolicMathText text={s} /></li>)}</ol>}</section>
          <section className="rounded-lg border border-amber-200 bg-amber-50 p-4"><h4 className="font-bold text-amber-950">Common mistake</h4><p className="mt-1 text-sm text-amber-950"><SymbolicMathText text={topic.pitfall} /></p></section>
          </>}
          <section><h4 className="font-bold">Generated topic practice</h4><p className="mt-1 text-sm text-slate-600">Open a generated question for this topic, then choose a difficulty or mixed practice if you wish.</p><button type="button" disabled={!casOnline} onClick={() => onPractice(paper.module, topic.id)} className="mt-3 min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Practise this topic</button>{!casOnline && <p role="status" className="mt-2 text-sm text-slate-600">Connect to the calculation service to generate practice questions.</p>}</section>
        </article>
      </div>
      <p className="text-xs text-slate-600">Independent KuffMath educational material. Topic mapping based on <a className="underline" href={CURRICULUM_SOURCE.url} target="_blank" rel="noreferrer">Cambridge 9709 syllabus (2026–2027, version 5)</a>. Not endorsed by Cambridge. No student data is collected by this Learning Centre.</p>
    </section>
  );
}

function ExpandedLesson({ lesson }: { lesson: DetailedLesson }) {
  return <div className="space-y-5">
    <section className="space-y-3"><h4 className="text-lg font-bold">Understand the concepts</h4>{lesson.notes.map(n => <div key={n.title}><h5 className="font-semibold"><SymbolicMathText text={n.title} /></h5><p className="mt-1 leading-relaxed text-slate-700"><SymbolicMathText text={n.text} /></p></div>)}</section>
    <section className="rounded-xl border border-sky-200 bg-sky-50 p-4"><h4 className="font-bold">Formula reference</h4><ul className="mt-2 list-disc space-y-2.5 pl-5">{lesson.formulas.map(f => <li key={f}><FormulaLine text={f} /></li>)}</ul></section>
    <section className="space-y-3"><h4 className="text-lg font-bold">Worked examples</h4>{lesson.examples.map((e,i) => <details key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><summary className="cursor-pointer font-semibold">Example {i+1} · {e.level}: <SymbolicMathText text={e.question} /></summary><ol className="mt-3 list-decimal space-y-2 pl-5">{e.steps.map((step,j) => <li key={j}><SymbolicMathText text={step.trim()} /></li>)}</ol></details>)}</section>
    <section className="rounded-xl border border-amber-200 bg-amber-50 p-4"><h4 className="font-bold">Common mistakes</h4><ul className="mt-2 list-disc space-y-1 pl-5">{lesson.mistakes.map(m => <li key={m}><SymbolicMathText text={m} /></li>)}</ul></section>
    <section><h4 className="font-bold">Examination technique</h4><p className="mt-1 text-slate-700"><SymbolicMathText text={lesson.exam} /></p></section>
    <section><h4 className="font-bold">STEM application</h4><p className="mt-1 text-slate-700"><SymbolicMathText text={lesson.application} /></p></section>
    <section className="space-y-3"><h4 className="text-lg font-bold">Topic-specific self-check</h4><p className="text-sm text-slate-600">Attempt on paper before opening hints or solutions. These fixed questions are not automatically graded and do not update mastery.</p>{lesson.practice.map((p,i) => <div key={i} className="rounded-xl border border-slate-200 p-4"><p className="font-semibold">{i+1}. {p.level} · <SymbolicMathText text={p.question} /></p><details className="mt-2"><summary className="cursor-pointer text-sky-800">Hint</summary><p className="mt-1"><SymbolicMathText text={p.hint} /></p></details><details className="mt-2"><summary className="cursor-pointer text-sky-800">Check your solution</summary><p className="mt-1"><SymbolicMathText text={p.answer} /></p></details></div>)}</section>
  </div>;
}
