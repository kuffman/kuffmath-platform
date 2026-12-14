import { useEffect, useRef, useState } from 'react';
import { MathDisplay } from '@/engine/math/MathDisplay';
import { MathInput } from '@/engine/math/MathInput';
import { generatePracticeProblem, verifyMathStep } from '@/services/casApi';
import { PAPERS, topicsForPaper } from '@/curriculum/cambridge-9709/curriculum';
import type { PracticeProblem } from '@/types/math';
import { EXAM_SPECS, questionPlan, durationMinutes, remainingSeconds, canEdit, classifyAnswer, summarizeExam, type ExamPaperId, type ExamMode, type AnswerStatus } from '@/engine/exam/cambridgeExam';

type Phase = 'select' | 'preparing' | 'active' | 'grading' | 'results';
type Result = { status: AnswerStatus; message: string; retryable: boolean };
const button = 'min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 disabled:opacity-50';
const primary = 'min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
const panel = 'rounded-xl border border-slate-200 bg-white p-4 text-slate-900 sm:p-5';
const clock = (seconds: number) => `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;

export function CambridgeExam() {
  const [paperId,setPaperId] = useState<ExamPaperId>('1');
  const [mode,setMode] = useState<ExamMode>('coverage');
  const [phase,setPhase] = useState<Phase>('select');
  const [questions,setQuestions] = useState<PracticeProblem[]>([]);
  const [answers,setAnswers] = useState<string[]>([]);
  const [index,setIndex] = useState(0);
  const [seconds,setSeconds] = useState(0);
  const [progress,setProgress] = useState(0);
  const [results,setResults] = useState<Result[]>([]);
  const [error,setError] = useState('');
  const [expired,setExpired] = useState(false);
  const mounted = useRef(true);
  const busy = useRef(false);
  const deadline = useRef(0);
  const answerRef = useRef<string[]>([]);
  const questionRef = useRef<PracticeProblem[]>([]);
  const resultsRef = useRef<Result[]>([]);
  const phaseRef = useRef<Phase>('select');
  const transition = (next:Phase) => { phaseRef.current=next; setPhase(next); };
  const paper = PAPERS.find(p=>p.id===paperId)!;
  const spec = EXAM_SPECS[paperId];
  const count = mode==='quick' ? 3 : spec.count;
  useEffect(()=>{mounted.current=true; return ()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    if (!['preparing','active','grading'].includes(phase)) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue=''; };
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[phase]);

  async function start() {
    if (busy.current || phaseRef.current!=='select') return;
    busy.current=true; setError(''); setProgress(0); transition('preparing');
    try {
      const plan=questionPlan(paperId,mode);
      const qs:PracticeProblem[]=[];
      for (const topic of plan) {
        let q:PracticeProblem|undefined;
        for(let i=0;i<3;i++) {
          const candidate=await generatePracticeProblem(paper.module,{topicId:topic,difficulty:'exam'});
          if (!mounted.current) return;
          if(candidate.moduleId!==paper.module || candidate.syllabusTopicId!==topic || candidate.practiceDifficulty!=='exam') throw new Error('Question bank returned an unexpected topic or difficulty.');
          if(!qs.some(old=>old.id===candidate.id || (old.promptText===candidate.promptText && old.promptLatex===candidate.promptLatex))) { q=candidate; break; }
        }
        if(!q) throw new Error('A distinct question could not be generated. Please try again.');
        qs.push(q); setProgress(qs.length);
      }
      questionRef.current=qs; setQuestions(qs);
      answerRef.current=qs.map(()=> ''); setAnswers(answerRef.current);
      resultsRef.current=[]; setResults([]); setIndex(0); setExpired(false);
      deadline.current=Date.now()+durationMinutes(paperId,mode)*60000;
      setSeconds(remainingSeconds(deadline.current)); transition('active');
    } catch(err) {
      if(mounted.current) {setError(err instanceof Error?err.message:'Could not prepare practice set.'); transition('select');}
    } finally {busy.current=false;}
  }

  async function grade(retry=false) {
    if(busy.current || phaseRef.current!==(retry?'results':'active')) return;
    busy.current=true;
    if(!retry) setExpired(!canEdit(deadline.current));
    transition('grading'); setError(''); setProgress(0);
    const qs=questionRef.current; const submitted=[...answerRef.current];
    const next=retry?[...resultsRef.current]:[];
    try {
      for(let i=0;i<qs.length;i++) {
        if(retry && !next[i]?.retryable) {setProgress(i+1);continue;}
        const q=qs[i]; const answer=submitted[i]?.trim()??'';
        if(!answer) next[i]={status:'blank',message:'No answer submitted.',retryable:false};
        else {
          try {
            const response=await verifyMathStep({student_latex:answer,target_latex:q.targetLatex,topic_tag:q.topicTag,domain:'real',require_constant_of_integration:false,check_mode:'final'});
            const status=classifyAnswer(response);
            next[i]={status,message:response.message,retryable:false};
          } catch {
            next[i]={status:'ungraded',message:'Verification service unavailable or request rejected. Review manually or retry verification.',retryable:true};
          }
        }
        if(!mounted.current) return;
        setProgress(i+1);
      }
      resultsRef.current=next; setResults(next); transition('results');
    } finally {busy.current=false;}
  }

  useEffect(()=>{
    if(phase!=='active') return;
    const tick=()=>{
      const left=remainingSeconds(deadline.current); setSeconds(left);
      if(left===0) void grade();
    };
    tick(); const id=window.setInterval(tick,250);
    document.addEventListener('visibilitychange',tick); window.addEventListener('focus',tick);
    return ()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',tick);window.removeEventListener('focus',tick);};
    // The deadline and answer snapshot are refs; restarting a timer on each keystroke is unnecessary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[phase]);

  function changeAnswer(value:string) {
    if(phaseRef.current!=='active' || !canEdit(deadline.current)) return;
    const next=[...answerRef.current]; next[index]=value; answerRef.current=next; setAnswers(next);
  }
  function submit() {
    if(phaseRef.current!=='active') return;
    if(!canEdit(deadline.current) || window.confirm('Submit now? Your answers will be locked and solutions revealed after checking.')) void grade();
  }
  if(phase==='select') return <section className={`${panel} space-y-4`}>
    <h2 className="text-xl font-bold">Cambridge 9709 · Timed practice</h2>
    <p className="text-sm">Original scalar-answer practice, not a full Cambridge mock. Use paper for working; no hints or answer checking during the session.</p>
    <div className="grid gap-2 sm:grid-cols-2">{PAPERS.map(p=><button type="button" key={p.id} aria-pressed={paperId===p.id} onClick={()=>setPaperId(p.id)} className={`${button} text-left ${paperId===p.id?'ring-2 ring-sky-700':''}`}>Paper {p.id} · {p.title}</button>)}</div>
    <div className="grid gap-2 sm:grid-cols-2">{(['coverage','quick'] as const).map(m=><button type="button" key={m} aria-pressed={mode===m} onClick={()=>setMode(m)} className={`${button} text-left ${mode===m?'ring-2 ring-sky-700':''}`}>{m==='coverage'?`Coverage set · ${spec.count} questions · ${spec.minutes} min`:'Quick drill · 3 questions · 5 min'}</button>)}</div>
    <p className="text-sm">{mode==='coverage'?'Every principal topic appears at least once. The time allowance matches the selected official paper, but the tasks are shorter and the score is not out of official marks.':'Three randomly selected distinct topics; useful for short sessions.'} Official paper reference: {spec.minutes} min, {spec.officialMarks} marks.</p>
    <p className="text-sm text-slate-600">The timer starts only when questions are ready. Do not leave this screen or refresh: sessions are not saved. This is self-supervised practice; other application tools are not locked down. Results remain separate from mastery history.</p>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    <button type="button" className={primary} onClick={()=>void start()}>Start timed practice</button>
  </section>;
  if(phase==='preparing'||phase==='grading') return <section className={panel} aria-live="polite"><h2 className="font-bold">{phase==='preparing'?'Preparing questions':'Checking locked answers'}</h2><p>{progress} / {phase==='preparing'?count:questions.length}</p><progress className="w-full" value={progress} max={phase==='preparing'?count:questions.length}/><p className="text-sm">Keep this page open. No timer runs during preparation or grading.</p></section>;
  if(phase==='active') {
    const q=questions[index];
    return <section className="space-y-3">
      <div className={`${panel} flex flex-wrap items-center justify-between gap-3`}><div><h2 className="font-bold">Paper {paperId} · {paper.title}</h2><p className="text-sm">{answers.filter(a=>a.trim()).length}/{questions.length} answered</p></div><strong aria-label="Time remaining" className={seconds<60?'text-red-700 text-xl':'text-xl'}>{clock(seconds)}</strong><button type="button" className={primary} onClick={submit}>Submit practice</button></div>
      <nav aria-label="Question navigation" className={`${panel} flex flex-wrap gap-2`}>{questions.map((_,i)=><button type="button" key={i} aria-current={i===index?'step':undefined} aria-label={`Question ${i+1}, ${answers[i]?.trim()?'answered':'blank'}`} className={`${button} ${i===index?'ring-2 ring-sky-700':''}`} onClick={()=>setIndex(i)}>{i+1}{answers[i]?.trim()?' ✓':''}</button>)}</nav>
      <article className={`${panel} space-y-4`}><h3 className="font-bold">Question {index+1} of {questions.length} · {q.title}</h3><p>{q.promptText}</p><MathDisplay latex={q.promptLatex} displayMode/><p className="text-sm">Write your method on paper. Enter the exact scalar answer{q.answerUnit?' without units; include units in your written work':''}.</p><MathInput key={q.id} value={answers[index]??''} onChange={changeAnswer}/><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={index===0} onClick={()=>setIndex(i=>i-1)}>Previous</button><button type="button" className={button} disabled={index===questions.length-1} onClick={()=>setIndex(i=>i+1)}>Next</button></div></article>
    </section>;
  }
  const summary=summarizeExam(results.map(r=>r.status));
  const reviewTopics=[...new Set(questions.filter((_,i)=>results[i]?.status==='incorrect'||results[i]?.status==='blank').map(q=>q.syllabusTopicId))];
  return <section className="space-y-3">
    <div className={`${panel} space-y-3`}><h2 className="text-xl font-bold">Paper {paperId} · Practice report</h2><p>{expired?'Time expired; answers were locked.':'Practice submitted.'}</p><p className="text-xl font-bold">{summary.correct} correct / {summary.total} questions{summary.percentage===null?' · incomplete verification':` · ${summary.percentage}%`}</p><p>{summary.incorrect} incorrect · {summary.blank} blank · {summary.ungraded} ungraded</p><p className="text-sm">Final-answer accuracy only. No official marks, grades or automatic method credit; exam results do not change mastery.</p>{results.some(r=>r.retryable)&&<button type="button" className={button} onClick={()=>void grade(true)}>Retry unavailable checks</button>}<button type="button" className={primary} onClick={()=>transition('select')}>New practice set</button></div>
    <div className={panel}><h3 className="font-bold">Suggested revision</h3>{reviewTopics.length?<ul className="list-disc pl-5">{reviewTopics.map(id=><li key={id}>{topicsForPaper(paperId).find(t=>t.id===id)?.title??id}</li>)}</ul>:<p>No missed topics identified in graded/blank answers.</p>}<p className="text-sm">Review these topics in Learn. Ungraded answers need manual review, not an automatic weakness diagnosis.</p></div>
    {questions.map((q,i)=><article key={q.id} className={`${panel} space-y-3`}><h3 className="font-bold">Q{i+1} · {q.title} — {results[i]?.status}</h3><p>{q.promptText}</p><MathDisplay latex={q.promptLatex}/><p>Your answer:</p>{answers[i]?.trim()?<MathDisplay latex={answers[i]}/>:<p>(blank)</p>}<p>{results[i]?.message}</p><details><summary className="cursor-pointer font-semibold">Review worked solution</summary>{q.markScheme?.map(step=><div key={step.step_index} className="my-2"><p>{step.criterion}</p><MathDisplay latex={step.working_latex}/></div>)}<p>Expected exact answer:</p><MathDisplay latex={q.targetLatex}/>{q.answerUnit&&<p>Unit: {q.answerUnit}</p>}</details></article>)}
  </section>;
}
