import test from "node:test";
import assert from "node:assert/strict";
import { isGraded, recordVerification, loadBktState } from "../src/engine/mastery/bktClient.ts";

const moduleId = "module_1_indices_surds";
const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};

test("only conclusive results update a supported mastery record", () => {
  recordVerification(moduleId, { feedback_type: "correct", is_equivalent: true });
  const first = loadBktState()[moduleId];
  assert.equal(first.attempts, 1);
  assert.ok(Math.abs(first.pKnown - 0.685) < 1e-12);
  const snapshot = [...storage.entries()];
  for (const feedback_type of ["indeterminate", "undefined", "syntax_error", "unknown"]) {
    for (const is_equivalent of [true, false]) {
      const result = { feedback_type, is_equivalent };
      assert.equal(isGraded(result), false);
      recordVerification(moduleId, result);
    }
  }
  recordVerification("uni_complex_analysis", { feedback_type: "correct", is_equivalent: true });
  assert.deepEqual([...storage.entries()], snapshot);
  recordVerification(moduleId, { feedback_type: "incorrect", is_equivalent: false });
  assert.equal(loadBktState()[moduleId].attempts, 2);
});

test("contradictory or incomplete responses are ungraded", () => {
  assert.equal(isGraded({feedback_type: "correct", is_equivalent: false}), false);
  assert.equal(isGraded({feedback_type: "incorrect", is_equivalent: true}), false);
  assert.equal(isGraded({feedback_type: "incorrect"}), false);
});
