import assert from "node:assert/strict";
import test from "node:test";
import { integrateRk4 } from "../src/curriculum/university/labs/rk4.ts";
test("fourth order convergence against exp(1), y'=y, y(0)=1", () => {
  const errors = [8,16,32,64].map(n => {
    const points = integrateRk4((_, y) => y, 0, 1, 1/n, n);
    assert.equal(points.length,n+1);
    assert.equal(points.at(-1)[0],1);
    return Math.abs(points.at(-1)[1]-Math.E);
  });
  console.log("RK4 endpoint errors", errors);
  for (let i=1;i<errors.length;i++) {
    const ratio = errors[i-1]/errors[i];
    assert.ok(ratio>14 && ratio<17);
  }
  assert.ok(errors[3] < 2e-9);
});
