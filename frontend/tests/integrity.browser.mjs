// Optional smoke test. From frontend after a same-origin build. All HTTP is intercepted.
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
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin) { errors.push("external request"); return route.abort(); }
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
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
      return route.fulfill({ status, json });
    }
    const path = resolve("dist", url.pathname === "/" ? "index.html" : url.pathname.slice(1));
    if (!path.startsWith(resolve("dist") + "/") || !existsSync(path)) return route.abort();
    return route.fulfill({ path });
  });
  await page.goto(origin);
  const click = text => page.getByText(text, { exact: true }).first().click();
  const shown = text => page.getByText(text).first().waitFor({ state: "visible" });
  const stored = () => page.evaluate(() => localStorage.getItem("kuffmath_bkt_mastery_v1"));
  const enter = field => field.evaluate(el => {
    el.setValue("x^x");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const slider = (index, value) => page.locator('input[type="range"]').nth(index).evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);

  await page.locator("input[name=access]").fill(token);
  await click("Connect");
  await click("Complex Analysis");
  await click("Inversion 1/z");
  await slider(0, 0);
  await slider(1, 0);
  await shown("Pole at z₀");
  await shown("No local scaling or rotation available");
  await click("Mode 2: Poles & Residue Contours");
  await slider(1, 0.5);
  await slider(2, 0.5);
  await shown("Undefined integral");
  assert.equal(await page.getByText("Numeric value:").count(), 0);
  await slider(2, 0.6);
  await shown("Numeric value: 3.14159");
  console.log("PASS inversion pole, boundary suppression and regular contour recovery");

  await click("Step Verifier");
  const initial = await stored();
  await enter(page.locator("math-field").first());
  await click("Submit Final Answer");
  await shown("Ungraded · mastery unchanged");
  assert.equal(await stored(), initial);
  console.log("PASS ungraded scratchpad and unchanged mastery");

  await click("Exam Simulator");
  await page.getByRole("button", { name: /^Start / }).first().click();
  await page.locator("math-field").first().waitFor();
  const fields = await page.locator("math-field").all();
  for (const field of fields) await enter(field);
  await click("Submit Paper");
  await shown("No graded answers");
  assert.equal(await page.getByText("Ungraded", { exact: true }).count(), fields.length);
  assert.equal(await stored(), initial);
  assert.deepEqual(errors, []);
  console.log("PASS ungraded exam, score exclusion and unchanged mastery", fields.length);
} finally {
  await browser.close();
}
