import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {EXAM_SPECS,questionPlan,durationMinutes,remainingSeconds,canEdit,classifyAnswer,summarizeExam}=require(process.env.KMT_EXAM_TEST_MODULE);
for(const [id,spec] of Object.entries(EXAM_SPECS)) {
  test(`coverage ${id}: count and every topic`,()=>{
    const plan=questionPlan(id,'coverage',()=>0.42);
    assert.equal(plan.length,spec.count);
    assert.equal(new Set(plan).size,spec.topics);
    assert.ok(plan.every(t=>t.startsWith(id+'.')));
    assert.equal(durationMinutes(id,'coverage'),spec.minutes);
  });
  test(`quick ${id}: distinct topics and time`,()=>{
    const plan=questionPlan(id,'quick',()=>0.42);
    assert.equal(plan.length,3);assert.equal(new Set(plan).size,3);
    assert.equal(durationMinutes(id,'quick'),5);
  });
}
test('deadline derives from elapsed time, not ticks',()=>{assert.equal(remainingSeconds(60000,12001),48);assert.equal(remainingSeconds(60000,90000),0);assert.equal(canEdit(60000,59999),true);assert.equal(canEdit(60000,60000),false);});
test('graded outcomes and inconclusive responses',()=>{for(const [feedback_type,is_equivalent,expected] of [['correct',true,'correct'],['incorrect',false,'incorrect'],['misconception',false,'incorrect'],['syntax_error',false,'ungraded'],['indeterminate',false,'ungraded'],['undefined',false,'ungraded'],['correct',false,'ungraded'],['incorrect',true,'ungraded']])assert.equal(classifyAnswer({feedback_type,is_equivalent,message:''}),expected);});
test('blank counts in denominator',()=>assert.deepEqual(summarizeExam(['correct','incorrect','blank']),{correct:1,incorrect:1,blank:1,ungraded:0,total:3,percentage:33}));
test('no misleading percentage when ungraded',()=>assert.equal(summarizeExam(['correct','ungraded']).percentage,null));
test('all blank gives zero, empty gives no score',()=>{assert.equal(summarizeExam(['blank','blank']).percentage,0);assert.equal(summarizeExam([]).percentage,null);});
