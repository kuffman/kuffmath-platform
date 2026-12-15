import { useEffect, useState } from "react";
import { PAPERS, TOPICS, topicsForPaper, type PaperId } from "@/curriculum/cambridge-9709/curriculum";
import { clearCambridgeProgress, loadCambridgeProgress, recommend, summarize, summarizeTopics, emptyProgress, type Progress } from "@/engine/mastery/cambridgeProgress";
import type { PreUniModuleId, PracticeDifficulty } from "@/types/math";

function read(): { progress: Progress; error: string | null } {
  try { return { progress: loadCambridgeProgress(), error: null }; }
  catch { return { progress: emptyProgress(), error: "Local practice history is unavailable. Storage may be blocked or invalid. No history has been overwritten." }; }
}
export function CambridgeProgressPanel({ onPractice, practiceBusy = false, dashboard = false }: { onPractice?: (module: PreUniModuleId, topic: string, level: PracticeDifficulty) => void; practiceBusy?: boolean; dashboard?: boolean }) {
  const [snapshot, setSnapshot] = useState(read);
  const [paperId, setPaperId] = useState<PaperId>("1");
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => {
    const refresh = () => setSnapshot(read());
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("storage", refresh); };
  }, []);
  const { progress, error } = snapshot;
  const paper = PAPERS.find(p => p.id === paperId)!;
  const topics = topicsForPaper(paperId);
  const suggestion = recommend(progress, topics.map(t => t.id));
  const suggestedTopic = topics.find(t => t.id === suggestion?.topic);
  const overall = summarizeTopics(progress, TOPICS.map(t => t.id));
  const globalSuggestion = recommend(progress, TOPICS.map(t => t.id));
  const globalTopic = TOPICS.find(t => t.id === globalSuggestion?.topic);
  const globalPaper = PAPERS.find(p => globalTopic?.id.startsWith(p.id + "."));
  const accuracyLabel = (accuracy: number | null) => accuracy === null ? "Not yet assessed" : `${Math.round(accuracy * 100)}%`;
  const buttonClass = "min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-50";
  return <section className="workspace-card min-w-0 space-y-4" aria-label="Cambridge practice progress" style={{padding:"clamp(0.75rem, 2.5vw, 1.75rem)"}}>
    <h2 className="problem-title">{dashboard ? "My Cambridge progress" : "Cambridge 9709 · Mistake tracker & practice progress"}</h2>
    <p className="text-sm text-slate-600">Cambridge 9709 · Papers 1, 3, 4 and 5. First graded answer per generated question; in-app hints or revealed solutions count as assistance. Retained records are local to this browser (up to 500 graded questions); no names, answers or working are stored. Examination scores are excluded. This is practice evidence, not an official grade or calibrated mastery estimate.</p>
    <div className="flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={() => setSnapshot(read())}>Refresh history</button></div>
    {error ? <p role="alert" className="text-amber-800">{error}</p> : <>
    <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-4">{[["Independent attempts",overall.attempts],["Independent correct",overall.correct],["Independent accuracy",accuracyLabel(overall.accuracy)],["Assisted questions",overall.assisted]].map(([label,value]) => <div key={label} className="min-w-0 rounded-xl border border-slate-200 p-3"><p className="text-sm text-slate-600">{label}</p><p className="mt-1 break-words text-xl font-bold tabular-nums">{value}</p></div>)}</div>
    {dashboard && <>
      <p className="text-sm text-slate-700">{overall.independentlyPractised}/{overall.topicCount} topics independently practised · {overall.strongEvidence} with strong practice evidence. Development-test records, if present, are included; these are not necessarily the student's own attempts.</p>
      {globalSuggestion && globalTopic && globalPaper && <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-slate-900"><p className="text-xs font-bold uppercase text-sky-900">Recommended next practice · all four papers</p><p className="mt-1 font-bold">{globalTopic.id} {globalTopic.title}</p><p className="text-sm">{globalSuggestion.correct < globalSuggestion.attempts ? "Review the lesson, then retry independently." : "Build or extend independent practice evidence."}</p>{onPractice && <button type="button" disabled={practiceBusy} className={`${buttonClass} mt-3 bg-slate-900 text-white`} onClick={() => onPractice(globalPaper.module,globalTopic.id,"standard")}>Practise recommended topic</button>}</div>}
    </>}
    <h3 className="text-base font-bold">{dashboard ? "Progress by paper" : "Select paper"}</h3>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Select paper">{PAPERS.map(p => { const stats = summarizeTopics(progress,topicsForPaper(p.id).map(t=>t.id)); return <button type="button" key={p.id} aria-pressed={paperId===p.id} onClick={() => setPaperId(p.id)} className={`${buttonClass} min-w-0 text-left ${paperId===p.id ? "bg-slate-900 text-white" : "bg-white text-slate-900"}`}><span className="block text-xs">Paper {p.id}</span><span className="block font-bold break-words">{p.title}</span>{dashboard && <><span className="mt-2 block text-xs">{stats.correct}/{stats.attempts} independent correct · {stats.assisted} assisted</span><span className="block text-xs">{accuracyLabel(stats.accuracy)}{stats.accuracy===null ? "" : " independent accuracy"} · {stats.independentlyPractised}/{stats.topicCount} topics practised</span></>}</button>; })}</div>
    <h3 className="text-base font-bold">Paper {paper.id} · topic evidence</h3>
    {practiceBusy && <p role="status" className="text-sm text-slate-600">Question service busy. Practice links will be available when the current request finishes.</p>}
    {suggestion && suggestedTopic && <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-slate-900"><p className="font-semibold">Suggested next practice: {suggestedTopic.id} {suggestedTopic.title}</p><p className="text-sm">{suggestion.status === "Needs revision" || suggestion.correct < suggestion.attempts ? "Review the lesson and retry without hints." : "Build independent practice evidence."}</p>{onPractice && <button type="button" className={`${buttonClass} mt-2 bg-slate-900 text-white`} disabled={practiceBusy} onClick={() => onPractice(paper.module,suggestedTopic.id,"standard")}>Practise this topic</button>}</div>}
    <div className="space-y-2">{topics.map(t => { const s = summarize(progress,t.id); return <div key={t.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{t.id} {t.title}</strong><span className="text-sm">{s.status}</span></div><p className="text-sm text-slate-600">{s.correct}/{s.attempts} independent correct · {s.assisted} assisted · {s.accuracy===null ? "Not yet assessed" : `${Math.round(s.accuracy*100)}% accuracy`}</p>{s.accuracy!==null && <div className="mt-2 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-sky-700" style={{width:`${s.accuracy*100}%`}} /></div>}{s.codes.length>0 && <p className="mt-2 text-xs text-slate-600">Verifier-reported codes (not diagnoses): {s.codes.map(c=>`${c.code} (${c.count})`).join(", ")}</p>}{onPractice && <button type="button" className={`${buttonClass} mt-2`} disabled={practiceBusy} onClick={() => onPractice(paper.module,t.id,"standard")}>Practise topic</button>}</div>; })}</div>
    <p className="text-xs text-slate-600">Strong practice evidence: at least 5 independent graded questions, 80% correct, including 2 correct exam/challenge answers. Difficulty is not Cambridge-calibrated. Repeated generated prompts can occur.</p>
    </>}
    <details className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer py-2 text-sm font-semibold">Local history controls</summary><button type="button" className={buttonClass} onClick={() => setConfirmReset(v => !v)}>Reset Cambridge history</button>
    {confirmReset && <div className="rounded-lg border border-amber-300 p-3" role="alert"><p>Delete this browser's Cambridge practice records? Existing university-readiness data is not affected.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" className="hint-toggle-btn" onClick={() => { try { clearCambridgeProgress(); setSnapshot(read()); } catch { setSnapshot(s => ({...s, error:"Reset failed: storage is unavailable."})); } setConfirmReset(false); }}>Confirm delete</button><button type="button" className="hint-toggle-btn" onClick={() => setConfirmReset(false)}>Cancel</button></div></div>}
    </details>
  </section>;
}
