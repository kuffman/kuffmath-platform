import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { connect, verifyMathStep } from "../src/services/casApi.ts";

test("single-flight requests never retry a failed calculation elsewhere", async () => {
  const token = randomBytes(32).toString("hex");
  const routes = [];
  globalThis.window = {isSecureContext:true};
  globalThis.fetch = async (path, options) => {
    routes.push(path);
    assert.equal(new Headers(options.headers).get("Authorization"), "Bearer " + token);
    assert.equal(options.redirect, "error");
    if (path === "/api/v1/session") return Response.json({role:"learner"});
    return Response.json({detail:"deadline"}, {status:408});
  };
  assert.equal(await connect(token),true);
  const request = {student_latex:"x",target_latex:"x"};
  const pair = await Promise.allSettled([verifyMathStep(request),verifyMathStep(request)]);
  assert.ok(pair.every(item => item.status === "rejected" && item.reason.message === "deadline"));
  assert.deepEqual(routes, ["/api/v1/session","/api/v1/verify"]);
});
