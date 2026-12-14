import { useState } from "react";
import { BookOpen, ArrowLeft, CheckCircle2 } from "lucide-react";
import { CURRICULUM_SOURCE, PAPERS, topicsForPaper, type PaperId } from "./curriculum";
import { PURE1, type DetailedLesson } from "./pure1";
import { MECHANICS } from "./mechanics";
import { STATISTICS1 } from "./statistics1";
import { PURE3 } from "./pure3";
import type { PreUniModuleId } from "@/types/math";

interface Props {
  initialPaper: PaperId;
  casOnline: boolean;
  onPractice: (module: PreUniModuleId) => void;
  onDashboard: () => void;
}

export function LearningCentre({ initialPaper, casOnline, onPractice, onDashboard }: Props) {
  const [paperId, setPaperId] = useState<PaperId>(initialPaper);
  const [topicId, setTopicId] = useState<string>(topicsForPaper(initialPaper)[0].id);
  const [showSolution, setShowSolution] = useState(false);
  const paper = PAPERS.find(p => p.id === paperId)!;
  const topics = topicsForPaper(paperId);
  const topic = topics.find(t => t.id === topicId) ?? topics[0];
  const detailed = PURE3[topic.id] ?? STATISTICS1[topic.id] ?? MECHANICS[topic.id] ?? PURE1[topic.id];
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
        <p className="mt-2 text-sm text-slate-200">Explore the syllabus, understand the ideas, then practise independently.</p>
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
          <div><p className="text-xs font-semibold text-sky-800">Section {topic.id} · syllabus p. {topic.page}</p><h3 className="mt-1 text-2xl font-bold">{topic.title}</h3><p className="mt-2 text-sm text-slate-600">{detailed ? "Expanded lesson · Original instructional content; independent validation pending." : "Starter lesson · Full objective-level teaching and assessment are still in development."}</p></div>
          <section><h4 className="mb-2 font-bold">Learning objectives</h4><ul className="space-y-2 text-sm text-slate-700">{topic.objectives.map(o => <li key={o} className="flex gap-2"><CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-sky-700" /><span>{o}</span></li>)}</ul></section>
          {detailed ? <ExpandedLesson key={topic.id} lesson={detailed} /> : <>
          <section><h4 className="mb-2 font-bold">Understand the concept</h4><p className="leading-relaxed text-slate-700">{topic.note}</p></section>
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4"><h4 className="font-bold">Worked example</h4><p className="mt-2 whitespace-pre-wrap text-slate-800">{topic.example}</p><button type="button" aria-expanded={showSolution} onClick={() => setShowSolution(v => !v)} className="mt-3 min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold">{showSolution ? "Hide solution" : "Reveal worked solution"}</button>{showSolution && <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-700">{topic.steps.map((s,i) => <li key={i}>{s}</li>)}</ol>}</section>
          <section className="rounded-lg border border-amber-200 bg-amber-50 p-4"><h4 className="font-bold text-amber-950">Common mistake</h4><p className="mt-1 text-sm text-amber-950">{topic.pitfall}</p></section>
          </>}
          <section><h4 className="font-bold">Generated topic practice</h4><p className="mt-1 text-sm text-slate-600">Open the Step Verifier, then choose a syllabus topic (including {topic.id}) and a difficulty. Mixed practice covers the selected paper.</p><button type="button" disabled={!casOnline} onClick={() => onPractice(paper.module)} className="mt-3 min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Open question bank</button>{!casOnline && <p role="status" className="mt-2 text-sm text-slate-600">Connect to the calculation service to generate practice questions.</p>}</section>
        </article>
      </div>
      <p className="text-xs text-slate-600">Independent KuffMath educational material. Topic mapping based on <a className="underline" href={CURRICULUM_SOURCE.url} target="_blank" rel="noreferrer">Cambridge 9709 syllabus (2026–2027, version 5)</a>. Not endorsed by Cambridge. No student data is collected by this Learning Centre.</p>
    </section>
  );
}

function ExpandedLesson({ lesson }: { lesson: DetailedLesson }) {
  return <div className="space-y-5">
    <section className="space-y-3"><h4 className="text-lg font-bold">Understand the concepts</h4>{lesson.notes.map(n => <div key={n.title}><h5 className="font-semibold">{n.title}</h5><p className="mt-1 leading-relaxed text-slate-700">{n.text}</p></div>)}</section>
    <section className="rounded-xl border border-sky-200 bg-sky-50 p-4"><h4 className="font-bold">Formula reference</h4><ul className="mt-2 list-disc space-y-2 pl-5">{lesson.formulas.map(f => <li key={f}>{f}</li>)}</ul></section>
    <section className="space-y-3"><h4 className="text-lg font-bold">Worked examples</h4>{lesson.examples.map((e,i) => <details key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><summary className="cursor-pointer font-semibold">Example {i+1} · {e.level}: {e.question}</summary><ol className="mt-3 list-decimal space-y-2 pl-5">{e.steps.map((step,j) => <li key={j}>{step.trim()}</li>)}</ol></details>)}</section>
    <section className="rounded-xl border border-amber-200 bg-amber-50 p-4"><h4 className="font-bold">Common mistakes</h4><ul className="mt-2 list-disc space-y-1 pl-5">{lesson.mistakes.map(m => <li key={m}>{m}</li>)}</ul></section>
    <section><h4 className="font-bold">Examination technique</h4><p className="mt-1 text-slate-700">{lesson.exam}</p></section>
    <section><h4 className="font-bold">STEM application</h4><p className="mt-1 text-slate-700">{lesson.application}</p></section>
    <section className="space-y-3"><h4 className="text-lg font-bold">Topic-specific self-check</h4><p className="text-sm text-slate-600">Attempt on paper before opening hints or solutions. These fixed questions are not automatically graded and do not update mastery.</p>{lesson.practice.map((p,i) => <div key={i} className="rounded-xl border border-slate-200 p-4"><p className="font-semibold">{i+1}. {p.level} · {p.question}</p><details className="mt-2"><summary className="cursor-pointer text-sky-800">Hint</summary><p className="mt-1">{p.hint}</p></details><details className="mt-2"><summary className="cursor-pointer text-sky-800">Check your solution</summary><p className="mt-1">{p.answer}</p></details></div>)}</section>
  </div>;
}
