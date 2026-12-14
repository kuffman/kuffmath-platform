import type { VerifyStepResponse } from '../../types/math';

export type ExamPaperId = '1' | '3' | '4' | '5';
export type ExamMode = 'quick' | 'coverage';
export type AnswerStatus = 'correct' | 'incorrect' | 'blank' | 'ungraded';
export const EXAM_SPECS = {
  '1': { topics: 8, count: 10, minutes: 110, officialMarks: 75 },
  '3': { topics: 9, count: 10, minutes: 110, officialMarks: 75 },
  '4': { topics: 5, count: 6, minutes: 75, officialMarks: 50 },
  '5': { topics: 5, count: 6, minutes: 75, officialMarks: 50 },
} as const;

// Inject a random function for reproducible tests. Every principal topic is included in coverage mode.
export function questionPlan(paper: ExamPaperId, mode: ExamMode, random = Math.random): string[] {
  const spec = EXAM_SPECS[paper];
  const topics = Array.from({length: spec.topics}, (_, i) => `${paper}.${i+1}`);
  const shuffle = (xs: string[]) => {
    for (let i = xs.length-1; i > 0; i--) {
      const j = Math.floor(random() * (i+1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    return xs;
  };
  if (mode === 'quick') return shuffle(topics).slice(0, 3);
  const extras = shuffle([...topics]).slice(0, spec.count-spec.topics);
  return shuffle([...topics, ...extras]);
}
export function durationMinutes(paper: ExamPaperId, mode: ExamMode): number {
  return mode === 'quick' ? 5 : EXAM_SPECS[paper].minutes;
}
export function remainingSeconds(deadline: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((deadline-now)/1000));
}
export function canEdit(deadline: number, now = Date.now()): boolean { return now < deadline; }
export function classifyAnswer(response: VerifyStepResponse): AnswerStatus {
  if (response.feedback_type === 'correct' && response.is_equivalent === true) return 'correct';
  if ((response.feedback_type === 'incorrect' || response.feedback_type === 'misconception') && response.is_equivalent === false) return 'incorrect';
  return 'ungraded';
}
export function summarizeExam(statuses: AnswerStatus[]) {
  const correct = statuses.filter(s=>s==='correct').length;
  const incorrect = statuses.filter(s=>s==='incorrect').length;
  const blank = statuses.filter(s=>s==='blank').length;
  const ungraded = statuses.filter(s=>s==='ungraded').length;
  const total = statuses.length;
  return { correct, incorrect, blank, ungraded, total, percentage: total && !ungraded ? Math.round(100*correct/total) : null };
}
