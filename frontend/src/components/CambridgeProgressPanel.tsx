import { useState } from "react";
import { PAPERS, topicsForPaper, type PaperId } from "@/curriculum/cambridge-9709/curriculum";
import { clearCambridgeProgress, loadCambridgeProgress, recommend, summarize, emptyProgress, type Progress } from "@/engine/mastery/cambridgeProgress";
import type { PreUniModuleId, PracticeDifficulty } from "@/types/math";

function read(): { progress: Progress; error: string | null } {
  try { return { progress: loadCambridgeProgress(), error: null }; }
  catch { return { progress: emptyProgress(), error: "Local practice history is unavailable. Storage may be blocked or invalid. No history has been overwritten." }; }
}
export function CambridgeProgressPanel({ onPractice, practiceBusy = false }: { onPractice?: (module: PreUniModuleId, topic: string, level: PracticeDifficulty) => void; practiceBusy?: boolean }) {
  const [snapshot, setSnapshot] = useState(read);
  const [paperId, setPaperId] = useState<PaperId>("1");
  const [confirmReset, setConfirmReset] = useState(false);
  const { progress, error } = snapshot;
  const paper = PAPERS.find(p => p.id === paperId)!;
  const topics = topicsForPaper(paperId);
  const suggestion = recommend(progress, topics.map(t => t.id));
  const suggestedTopic = topics.find(t => t.id === suggestion?.topic);
  const total = progress.records.filter(r => !r.assisted).length;
  const correct = progress.records.filter(r => !r.assisted && r.correct).length;
  return <section className="workspace-card space-y-4" aria-label="Cambridge practice progress">
    <h2 className="problem-title">Cambridge 9709 · Mistake tracker &amp; practice progress</h2>
    <p className="text-sm text-slate-600">This browser only. First graded answer per generated question; hints or revealed solutions are counted separately. No names, answers, or working are stored. History is limited to the most recent 500 graded questions, not an official grade or a calibrated mastery estimate.</p>
    <div className="flex flex-wrap gap-2"><button type="button" className="hint-toggle-btn" onClick={() => setSnapshot(read())}>Refresh history</button><button type="button" className="hint-toggle-btn" onClick={() => setConfirmReset(v => !v)}>Reset Cambridge history</button></div>
    {confirmReset && <div className="rounded-lg border border-amber-300 p-3" role="alert"><p>Delete this browser's Cambridge practice records? Existing university-readiness data is not affected.</p><div className="mt-2 flex gap-2"><button type="button" className="hint-toggle-btn" onClick={() => { try { clearCambridgeProgress(); setSnapshot(read()); } catch { setSnapshot(s => ({...s, error:"Reset failed: storage is unavailable."})); } setConfirmReset(false); }}>Confirm delete</button><button type="button" className="hint-toggle-btn" onClick={() => setConfirmReset(false)}>Cancel</button></div></div>}
    {error ? <p role="alert" className="text-amber-800">{error}</p> : <>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[["Independent attempts",total],["Correct answers",correct],["Assisted questions",progress.records.length-total]].map(([label,value]) => <div key={label} className="rounded-lg border p-3"><p className="text-sm">{label}</p><p className="text-2xl font-bold">{value}</p></div>)}</div>
    <div className="flex flex-wrap gap-2" aria-label="Select paper">{PAPERS.map(p => <button type="button" key={p.id} aria-pressed={paperId===p.id} onClick={() => setPaperId(p.id)} className={`rounded-lg border px-3 py-2 text-sm ${paperId===p.id ? "bg-slate-900 text-white" : "bg-white"}`}>Paper {p.id} · {p.title}</button>)}</div>
    {practiceBusy && <p role="status" className="text-sm text-slate-600">Question service busy. Practice links will be available when the current request finishes.</p>}
    {suggestion && suggestedTopic && <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-slate-900"><p className="font-semibold">Suggested next practice: {suggestedTopic.id} {suggestedTopic.title}</p><p className="text-sm">{suggestion.status === "Needs revision" || suggestion.correct < suggestion.attempts ? "Review the lesson and retry without hints." : "Build independent practice evidence."}</p>{onPractice && <button type="button" className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white" disabled={practiceBusy} onClick={() => onPractice(paper.module,suggestedTopic.id,"standard")}>Practise this topic</button>}</div>}
    <div className="space-y-2">{topics.map(t => { const s = summarize(progress,t.id); return <div key={t.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{t.id} {t.title}</strong><span className="text-sm">{s.status}</span></div><p className="text-sm text-slate-600">{s.correct}/{s.attempts} independent correct · {s.assisted} assisted · {s.accuracy===null ? "No independent accuracy yet" : `${Math.round(s.accuracy*100)}% accuracy`}</p>{s.accuracy!==null && <div className="mt-2 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-sky-700" style={{width:`${s.accuracy*100}%`}} /></div>}{s.codes.length>0 && <p className="mt-2 text-xs text-slate-600">Verifier-reported codes (not diagnoses): {s.codes.map(c=>`${c.code} (${c.count})`).join(", ")}</p>}{onPractice && <button type="button" className="mt-2 hint-toggle-btn" disabled={practiceBusy} onClick={() => onPractice(paper.module,t.id,"standard")}>Practise topic</button>}</div>; })}</div>
    <p className="text-xs text-slate-600">Strong practice evidence: at least 5 independent graded questions, 80% correct, including 2 correct exam/challenge answers. Difficulty is not Cambridge-calibrated. Repeated generated prompts can occur.</p>
    </>}
  </section>;
}
