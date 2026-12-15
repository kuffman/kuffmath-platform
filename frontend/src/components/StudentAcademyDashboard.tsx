import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Calculator, Compass, FileCheck2, BarChart3, GraduationCap, Plane, Target, Infinity as InfinityIcon, Cog } from "lucide-react";
import { PAPERS, TOPICS, topicsForPaper, type PaperId } from "@/curriculum/cambridge-9709/curriculum";
import { loadCambridgeProgress, recommend, type Progress } from "@/engine/mastery/cambridgeProgress";
import type { PreUniModuleId } from "@/types/math";

type Activity = "lab" | "solver" | "scratchpad" | "exam" | "mastery";
interface Props {
  personalized: boolean;
  casOnline: boolean;
  onLearn: (paper: PaperId) => void;
  onPractice: (module: PreUniModuleId) => void;
  onActivity: (activity: Activity) => void;
  onMechanicsLab: () => void;
}
const paperStyles = {
  "1": { Icon: Calculator, accent: "bg-blue-50 text-blue-800", description: "Algebra, functions, trigonometry and calculus" },
  "3": { Icon: InfinityIcon, accent: "bg-violet-50 text-violet-800", description: "Advanced calculus, vectors and complex numbers" },
  "4": { Icon: Cog, accent: "bg-teal-50 text-teal-800", description: "Forces, motion, momentum, energy and power" },
  "5": { Icon: BarChart3, accent: "bg-amber-50 text-amber-900", description: "Data, counting, probability and distributions" },
} as const;
const activities = [
  { id: "scratchpad", Icon: Calculator, title: "Question Banks", description: "Choose a Cambridge paper, topic and difficulty." },
  { id: "lab", Icon: Compass, title: "Visual Labs", description: "Explore mathematical models and graphs." },
  { id: "exam", Icon: FileCheck2, title: "Examinations", description: "Try timed drills and paper coverage sets." },
  { id: "mastery", Icon: BarChart3, title: "Progress & mistakes", description: "Review practice evidence and revision priorities." },
  { id: "solver", Icon: Calculator, title: "Problem Solver", description: "Explore solutions after attempting a problem." },
] as const;
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600";
function readProgress(enabled: boolean): { progress: Progress | null; unavailable: boolean } {
  if (!enabled) return { progress: null, unavailable: false };
  try { return { progress: loadCambridgeProgress(), unavailable: false }; }
  catch { return { progress: null, unavailable: true }; }
}
export function StudentAcademyDashboard({ personalized, casOnline, onLearn, onPractice, onActivity, onMechanicsLab }: Props) {
  const [snapshot, setSnapshot] = useState(() => readProgress(personalized));
  useEffect(() => {
    const refresh = () => setSnapshot(readProgress(personalized));
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("storage", refresh); };
  }, [personalized]);
  const progress = personalized ? snapshot.progress : null;
  const independent = progress?.records.filter(r => !r.assisted) ?? [];
  const correct = independent.filter(r => r.correct).length;
  const attemptedTopics = new Set(independent.map(r => r.topic)).size;
  const suggestion = progress && recommend(progress, TOPICS.map(t => t.id));
  const suggestedTopic = suggestion && TOPICS.find(t => t.id === suggestion.topic);
  const suggestedPaper = suggestedTopic && PAPERS.find(p => suggestedTopic.id.startsWith(p.id + "."));
  const needsReview = suggestion && suggestion.correct < suggestion.attempts;
  return <section aria-labelledby="academy-title" className="space-y-6">
    <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-6 text-white sm:p-9">
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 h-56 w-56 rounded-full border-[24px] border-sky-800/40" />
      <div className="relative max-w-2xl">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-sky-200"><GraduationCap size={20} aria-hidden="true" /> Cambridge Mathematics 9709{personalized ? " · Year 12 to Year 13" : ""}</p>
        <h2 id="academy-title" className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{personalized ? "Welcome, Jayden!" : "Your mathematics academy"}</h2>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-200">Build the mathematical confidence to solve unfamiliar problems, explain your reasoning and prepare for engineering.</p>
        {personalized && <p className="mt-3 text-sm font-medium text-sky-200">Personal learning goal: A* · Engineering and aerospace interests</p>}
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className={`${button} bg-white text-slate-900 hover:bg-sky-50`} onClick={() => onLearn(suggestedPaper?.id ?? "1")}>Start learning <ArrowRight size={16} aria-hidden="true" /></button>
          <button type="button" className={`${button} border border-slate-400 text-white hover:bg-slate-800 disabled:opacity-50`} disabled={!casOnline} onClick={() => onPractice(suggestedPaper?.module ?? "alevel_p1_pure")}>Open question banks</button>
        </div>
        {!casOnline && <p className="mt-3 text-sm text-slate-200">Lessons are available; generated practice requires the calculation service.</p>}
      </div>
    </div>
    {personalized && <section aria-labelledby="today-title" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 id="today-title" className="text-lg font-bold">My learning progress</h3><button type="button" className={`${button} border border-slate-200 bg-white text-slate-800`} onClick={() => onActivity("mastery")}>View progress <ArrowRight size={16} aria-hidden="true" /></button></div>
      {snapshot.unavailable ? <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Local practice history is unavailable. Nothing has been overwritten.</p> : progress && <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Independent attempts", independent.length], ["Correct answers", correct], ["Independent accuracy", independent.length ? `${Math.round(correct / independent.length * 100)}%` : "—"], ["Topics practised", `${attemptedTopics}/27`]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-600">{label}</p><p className="mt-2 text-2xl font-bold tabular-nums">{value}</p></div>)}
        </div>
        <p className="text-xs text-slate-600">All retained practice in this browser. Assisted questions and examination scores are excluded. Not a grade or mastery estimate.</p>
        {suggestedTopic && suggestedPaper && <div className="flex flex-col gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="flex items-center gap-2 text-sm font-bold text-sky-900"><Target size={17} aria-hidden="true" /> Suggested next step</p><p className="mt-1 font-semibold">{suggestedTopic.id} {suggestedTopic.title}</p><p className="mt-1 text-sm text-slate-700">{needsReview ? "Review the method and try another independent question." : "Build more independent practice evidence."} Open Paper {suggestedPaper.id} and choose this topic.</p></div><button type="button" className={`${button} shrink-0 bg-slate-900 text-white`} onClick={() => onLearn(suggestedPaper.id)}>Review paper <ArrowRight size={16} aria-hidden="true" /></button></div>}
      </>}
    </section>}
    <section aria-labelledby="pathways-title"><h3 id="pathways-title" className="text-xl font-bold">My learning pathways</h3><p className="mb-3 mt-1 text-sm text-slate-600">Cambridge 2026–2027 syllabus · 27 principal topics with expanded lessons; detailed objective validation continues.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{PAPERS.map(p => { const style = paperStyles[p.id]; const Icon = style.Icon; const topics = topicsForPaper(p.id); const count = topics.filter(t => independent.some(r => r.topic === t.id)).length; return <article key={p.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"><div className="flex items-center justify-between gap-2"><span className={`grid h-12 w-12 place-items-center rounded-xl ${style.accent}`}><Icon size={24} aria-hidden="true" /></span><span className="text-xs font-bold uppercase tracking-wide text-slate-500">Paper {p.id}</span></div><h4 className="mt-4 text-lg font-bold">{p.title}</h4><p className="mt-1 flex-1 text-sm text-slate-600">{style.description}</p><p className="mt-3 text-xs font-semibold text-slate-600">{topics.length} topics · {p.minutes} min reference</p>{progress && <><p className="mt-3 text-xs text-slate-600">{count}/{topics.length} topics independently practised</p><progress className="mt-1 h-2 w-full accent-sky-700" value={count} max={topics.length} aria-label={`${p.title}: topics independently practised`} /></>}<div className="mt-4 flex flex-wrap gap-2"><button type="button" className={`${button} bg-slate-900 text-white`} onClick={() => onLearn(p.id)}><BookOpen size={15} aria-hidden="true" /> Learn</button><button type="button" className={`${button} border border-slate-300 text-slate-800 disabled:opacity-50`} disabled={!casOnline} onClick={() => onPractice(p.module)}>Question bank</button></div></article>; })}</div>
    </section>
    <section aria-labelledby="activities-title"><h3 id="activities-title" className="mb-3 text-xl font-bold">Learning activities</h3><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{activities.map(({id,Icon,title,description}) => <button type="button" key={id} className="flex min-h-24 items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-sky-600 focus-visible:outline-2 focus-visible:outline-sky-600" onClick={() => onActivity(id)}><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-sky-800"><Icon size={20} aria-hidden="true" /></span><span className="flex-1"><span className="block font-bold">{title}</span><span className="mt-1 block text-sm text-slate-600">{description}</span></span><ArrowRight size={16} className="mt-1 shrink-0 text-slate-500" aria-hidden="true" /></button>)}</div></section>
    <section aria-labelledby="engineering-title" className="rounded-2xl border border-teal-200 bg-white p-5 sm:p-6"><div className="flex items-start gap-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800"><Plane size={26} aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-teal-800">Apply what you learn</p><h3 id="engineering-title" className="mt-1 text-xl font-bold">My engineering journey</h3><p className="mt-2 text-sm text-slate-600">Connect mechanics to motion and forces, and Pure Mathematics 3 to vectors, complex numbers and mathematical modelling.</p></div></div><div className="mt-4 flex flex-wrap gap-2"><button type="button" className={`${button} bg-teal-800 text-white`} onClick={onMechanicsLab}>Explore Mechanics Lab</button><button type="button" className={`${button} border border-slate-300 text-slate-800`} onClick={() => onLearn("3")}>Explore advanced mathematics</button></div><p className="mt-3 text-xs text-slate-600">Links to existing learning content and simulations; dedicated aerospace question banks are still planned.</p></section>
    {personalized && <p className="text-xs text-slate-500">Private local student presentation. This is not a separate authenticated student account, and progress is not synchronized across devices.</p>}
  </section>;
}
