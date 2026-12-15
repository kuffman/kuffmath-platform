import type { PracticeProblem, VerifyStepResponse, PracticeDifficulty } from "../../types/math";

export const STORAGE_KEY = "kmt_cambridge_progress_v1";
export const MAX_RECORDS = 500;
export type PracticeRecord = { id: string; topic: string; level: PracticeDifficulty; correct: boolean; assisted: boolean; code: string | null; at: number };
export type Progress = { version: 1; records: PracticeRecord[] };
export type TopicSummary = { topic: string; attempts: number; correct: number; assisted: number; accuracy: number | null; status: "Not started" | "Insufficient evidence" | "Needs revision" | "Developing" | "Strong practice evidence"; codes: { code: string; count: number }[] };
const topicPattern = /^(1\.[1-8]|3\.[1-9]|4\.[1-5]|5\.[1-5])$/;
const modules: Record<string,string> = { "1": "alevel_p1_pure", "3": "alevel_p3_pure", "4": "alevel_m1_mechanics", "5": "alevel_s1_stats" };
const levels = new Set<string>(["foundation", "standard", "exam", "challenge"]);
const codePattern = /^[A-Za-z0-9_-]{1,64}$/;
const idPattern = /^kmt9709-(1\.[1-8]|3\.[1-9]|4\.[1-5]|5\.[1-5])-\d{9}$/;
export const emptyProgress = (): Progress => ({ version: 1, records: [] });
function validRecord(v: unknown): v is PracticeRecord {
  if (!v || typeof v !== "object") return false;
  const r = v as PracticeRecord;
  return typeof r.id === "string" && idPattern.test(r.id) && typeof r.topic === "string" && topicPattern.test(r.topic) && r.id.startsWith(`kmt9709-${r.topic}-`) && levels.has(r.level) && typeof r.correct === "boolean" && typeof r.assisted === "boolean" && (r.code === null || (typeof r.code === "string" && codePattern.test(r.code))) && Number.isSafeInteger(r.at) && r.at >= 0;
}
export function decodeProgress(raw: string | null): Progress {
  if (raw === null) return emptyProgress();
  const p = JSON.parse(raw) as Progress;
  if (!p || p.version !== 1 || !Array.isArray(p.records) || p.records.length > MAX_RECORDS || !p.records.every(validRecord) || new Set(p.records.map(r => r.id)).size !== p.records.length) throw new Error("Progress data is invalid or unsupported. Reset it explicitly to start again.");
  return p;
}
export function makeRecord(p: PracticeProblem, response: VerifyStepResponse, assisted: boolean, at = Date.now()): PracticeRecord | null {
  const topic = p.syllabusTopicId;
  const level = p.practiceDifficulty;
  if (!topic || !topicPattern.test(topic) || !level || !levels.has(level) || modules[topic[0]] !== p.moduleId || !idPattern.test(p.id) || !p.id.startsWith(`kmt9709-${topic}-`)) return null;
  const correct = response.feedback_type === "correct" && response.is_equivalent === true;
  const incorrect = (response.feedback_type === "incorrect" || response.feedback_type === "misconception") && response.is_equivalent === false;
  if (!correct && !incorrect) return null;
  const code = incorrect && response.misconception_code && codePattern.test(response.misconception_code) ? response.misconception_code : null;
  return { id: p.id, topic, level, correct, assisted, code, at };
}
export function appendRecord(progress: Progress, record: PracticeRecord): Progress {
  if (!validRecord(record)) throw new Error("Invalid practice record.");
  if (progress.records.some(r => r.id === record.id)) return progress;
  return { version: 1, records: [...progress.records, record].slice(-MAX_RECORDS) };
}
export function summarize(progress: Progress, topic: string): TopicSummary {
  const rows = progress.records.filter(r => r.topic === topic);
  const independent = rows.filter(r => !r.assisted);
  const attempts = independent.length;
  const correct = independent.filter(r => r.correct).length;
  const accuracy = attempts ? correct / attempts : null;
  const highLevel = independent.filter(r => r.correct && (r.level === "exam" || r.level === "challenge")).length;
  const status: TopicSummary["status"] = !rows.length ? "Not started" : attempts < 5 ? "Insufficient evidence" : accuracy! < .6 ? "Needs revision" : accuracy! >= .8 && highLevel >= 2 ? "Strong practice evidence" : "Developing";
  const counts = new Map<string, number>();
  independent.forEach(r => { if (!r.correct && r.code) counts.set(r.code, (counts.get(r.code) ?? 0) + 1); });
  return { topic, attempts, correct, assisted: rows.length - attempts, accuracy, status, codes: [...counts].map(([code,count]) => ({code,count})).sort((a,b) => b.count-a.count || a.code.localeCompare(b.code)) };
}
export function recommend(progress: Progress, topics: string[]): TopicSummary | undefined {
  const rank = (s: TopicSummary) => s.status === "Needs revision" ? 0 : s.attempts > 0 && s.correct < s.attempts ? 1 : s.status === "Not started" || s.status === "Insufficient evidence" ? 2 : s.status === "Developing" ? 3 : 4;
  return topics.map(t => summarize(progress,t)).sort((a,b) => rank(a)-rank(b) || (a.accuracy ?? 1)-(b.accuracy ?? 1) || a.attempts-b.attempts)[0];
}
export function loadCambridgeProgress(): Progress { return decodeProgress(window.localStorage.getItem(STORAGE_KEY)); }
export function saveCambridgeRecord(record: PracticeRecord): boolean {
  const previous = loadCambridgeProgress();
  const next = appendRecord(previous,record);
  if (next === previous) return false;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return true;
}
export function clearCambridgeProgress(): void { window.localStorage.removeItem(STORAGE_KEY); }

/** Read-only aggregate of retained first graded answers, never an estimated grade. */
export function summarizeTopics(progress: Progress, topics: readonly string[]) {
  const unique = [...new Set(topics)];
  const summaries = unique.map(topic => summarize(progress, topic));
  const attempts = summaries.reduce((n,s) => n+s.attempts, 0);
  const correct = summaries.reduce((n,s) => n+s.correct, 0);
  const assisted = summaries.reduce((n,s) => n+s.assisted, 0);
  return {
    attempts, correct, assisted, accuracy: attempts ? correct/attempts : null,
    topicCount: unique.length,
    independentlyPractised: summaries.filter(s => s.attempts>0).length,
    strongEvidence: summaries.filter(s => s.status === "Strong practice evidence").length,
  };
}
