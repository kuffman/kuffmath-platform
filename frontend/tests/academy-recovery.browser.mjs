// Academy session recovery and Paper 1 persistence. From frontend after a same-origin build. All HTTP is intercepted.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright-core");
import { randomBytes } from "node:crypto";
const token = randomBytes(32).toString("hex");
const origin = "https://kmt.invalid";
const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(30000);
  const errors = [];
  const requests = [];
  let answer;
  let failSession = false;
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) { errors.push("external request"); return route.abort(); }
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      requests.push(url.pathname);
      if (failSession && url.pathname === "/api/v1/session") {
        failSession = false;
        return route.abort("failed");
      }
      const result = spawnSync(process.env.KMT_PYTHON ?? ".venv/bin/python", ["-c", [
        "import json,sys,random",
        "from fastapi.testclient import TestClient",
        "from app.main import create_app",
        "from app.core.config import Settings, Principal",
        "import os, hashlib",
        "app=create_app(Settings(principals=[Principal(role='learner',digest=hashlib.sha256(os.environ['TEST_ACCESS'].encode()).hexdigest())]))",
        "random.seed(101)",
        "with TestClient(app) as client:",
        "    response=client.request(sys.argv[1],sys.argv[2],**json.load(sys.stdin))",
        "    print(json.dumps([response.status_code,response.json()]))",
      ].join("\n"), req.method(), url.pathname], {
        cwd: "../backend", env: {...process.env, TEST_ACCESS:token}, input: JSON.stringify({headers:{authorization:req.headers().authorization ?? ""},json:req.postData() ? req.postDataJSON() : null}), encoding: "utf8", timeout: 10000,
      });
      assert.equal(result.status, 0, result.stderr);
      const [status, json] = JSON.parse(result.stdout);
      if (url.pathname === "/api/v1/generate") answer = json.target_latex;
      return route.fulfill({ status, json });
    }
    const path = resolve(process.env.KMT_DIST ?? "dist", url.pathname === "/" ? "index.html" : url.pathname.slice(1));
    if (!path.startsWith(resolve(process.env.KMT_DIST ?? "dist") + "/") || !existsSync(path)) return route.abort();
    return route.fulfill({ path });
  });
  await page.goto(origin);
  const click = text => page.getByText(text, { exact: true }).first().click();
  const ready = page.getByText("Calculation service ready", { exact: true });
  const practice = page.getByText("Practise this topic", { exact: true });
  const history = () => page.evaluate(() => JSON.parse(localStorage.getItem("kmt_cambridge_progress_v1")));
  const paper = page.getByLabel("Select paper").getByRole("button", { name: /Paper 1 / });
  await page.locator("input[name=access]").fill(token);
  await click("Connect");
  await ready.waitFor();
  await click("Learn");
  assert.equal(await practice.isEnabled(), true);
  await practice.click();
  await page.waitForFunction(() => document.querySelector("#topic-select")?.value === "1.1"
    && !document.querySelector("#topic-select").disabled && !!document.querySelector("math-field"));
  assert.ok(answer);
  await page.locator("math-field").first().evaluate((field, value) => {
    field.setValue(value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }, answer);
  await click("Submit Final Answer");
  await page.getByText("Independent first graded answer recorded.", { exact: true }).waitFor();
  const before = await history();
  assert.equal(before.records.length, 1);
  assert.equal(before.records[0].topic, "1.1");
  assert.equal(before.records[0].correct, true);
  assert.equal(before.records[0].assisted, false);
  await click("My Progress");
  assert.match(await paper.innerText(), /1\/1 independent correct/);
  console.log("PASS fresh connection and graded Paper 1 attempt");

  failSession = true;
  await page.reload();
  await page.getByText("Calculation service unavailable", { exact: true }).waitFor();
  await page.waitForLoadState("networkidle");
  assert.equal(failSession, false);
  await page.evaluate(() => {
    window.focusCount = 0;
    window.addEventListener("focus", () => window.focusCount++);
  });
  await click("Learn");
  assert.equal(await practice.isDisabled(), true);
  await ready.waitFor({ timeout: 12000 });
  assert.equal(await page.evaluate(() => window.focusCount), 0);
  assert.equal(await practice.isEnabled(), true);
  assert.deepEqual(requests, ["session", "generate", "verify", "session", "session"].map(p => "/api/v1/" + p));
  console.log("PASS automatic session recovery, no refocus or calculation replay");
  await click("My Progress");
  assert.deepEqual(await history(), before);
  assert.match(await paper.innerText(), /1\/1 independent correct/);
  assert.match(await paper.innerText(), /1\/8 topics practised/);
  assert.deepEqual(errors, []);
  console.log("PASS unchanged Paper 1 history and dashboard after reload");

  failSession = true;
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByText("Calculation service unavailable", { exact: true }).waitFor();
  await click("Question Banks");
  await ready.waitFor({ timeout: 8000 });
  assert.deepEqual(requests.slice(5), ["/api/v1/session", "/api/v1/generate"]);
  assert.deepEqual(await history(), before);
  console.log("PASS successful question generation clears unavailable status");

  await click("Disconnect");
  await click("Continue offline");
  await click("My Progress");
  assert.equal(await page.getByLabel("Cambridge practice progress").count(), 0);
  assert.deepEqual(await history(), before);
  assert.deepEqual(errors, []);
  console.log("PASS disconnected view hides and preserves Cambridge history");
} finally {
  await browser.close();
}
