import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const {practiceDestination, practiceSelection, revealPracticeTarget} = require(process.env.KMT_NAV_TEST_MODULE);
const papers = {alevel_p1_pure:"1.1", alevel_p3_pure:"3.4", alevel_m1_mechanics:"4.1", alevel_s1_stats:"5.1"};
for (const [module, topic] of Object.entries(papers)) {
  test(`Cambridge destination ${module}`,()=>assert.deepEqual(practiceDestination(module,topic),{mode:"cambridge",module,topic}));
  test(`wrong-paper topic discarded ${module}`,()=>assert.equal(practiceDestination(module,"6.1").topic,"mixed"));
  test(`legacy rejects Cambridge ${module}`,()=>assert.equal(practiceSelection("legacy",module).module,"all"));
}
test("Cambridge defaults to Paper 1",()=>assert.equal(practiceSelection("cambridge","all").module,"alevel_p1_pure"));
test("Cambridge rejects legacy module",()=>assert.equal(practiceSelection("cambridge","uni_ode_systems").module,"alevel_p1_pure"));
for(const module of ["all","alevel_s2_stats","uni_ode_systems","igcse_1_number"]) test(`legacy preserves ${module}`,()=>assert.deepEqual(practiceSelection("legacy",module,"3.4"),{mode:"legacy",module,topic:"mixed"}));
test("explicit topic survives bank entry",()=>assert.equal(practiceSelection("cambridge","alevel_p3_pure","3.4").topic,"3.4"));
test("mixed preserved",()=>assert.equal(practiceSelection("cambridge","alevel_p3_pure").topic,"mixed"));

for (const [module, count] of Object.entries({alevel_p1_pure:8,alevel_p3_pure:9,alevel_m1_mechanics:5,alevel_s1_stats:5})) {
  const paper = papers[module].split(".")[0];
  for (let i=1;i<=count;i++) {
    const topic=`${paper}.${i}`;
    test(`targeted revision ${topic}`,()=>assert.deepEqual(practiceDestination(module,topic),{mode:"cambridge",module,topic}));
  }
}
test("destination focus and scroll",()=>{
  const calls=[];
  revealPracticeTarget({focus:o=>calls.push(["focus",o]),scrollIntoView:o=>calls.push(["scroll",o])});
  assert.deepEqual(calls,[["focus",{preventScroll:true}],["scroll",{block:"start",inline:"nearest",behavior:"auto"}]]);
});
test("missing destination is safe",()=>assert.doesNotThrow(()=>revealPracticeTarget(null)));
