// Automated E2E + Cloud Run Failover verification against production dist/ build
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const APP_ORIGIN = "https://kuffmath-e2e.invalid";
const PRIMARY_HOST = "kufftech-m1-server.taila1966f.ts.net";
const FALLBACK_HOST = "kuffmath-cas-fallback-963749705203.europe-west1.run.app";

const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true });
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(30000);
  const pageErrors = [];
  let primaryAttempts = 0;
  let fallbackHits = 0;

  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());

    // Simulate unreachable primary Tailscale M1 node
    if (url.hostname === PRIMARY_HOST) {
      primaryAttempts += 1;
      return route.abort("failed");
    }

    // Route Cloud Run fallback traffic directly into local FastAPI TestClient
    if (url.hostname === FALLBACK_HOST) {
      fallbackHits += 1;
      const result = spawnSync(
        process.env.KMT_PYTHON ?? "../backend/.venv/bin/python",
        [
          "-c",
          [
            "import json, sys",
            "from fastapi.testclient import TestClient",
            "from app.main import app",
            "body = json.load(sys.stdin)",
            "with TestClient(app) as client:",
            "    if sys.argv[1] == 'GET':",
            "        res = client.get(sys.argv[2])",
            "    else:",
            "        res = client.post(sys.argv[2], json=body)",
            "    print(json.dumps([res.status_code, res.json()]))",
          ].join("\n"),
          req.method(),
          url.pathname,
        ],
        {
          cwd: "../backend",
          input: req.postData() ?? "null",
          encoding: "utf8",
          timeout: 15000,
        }
      );
      assert.equal(result.status, 0, result.stderr);
      const [status, json] = JSON.parse(result.stdout);
      return route.fulfill({ status, json });
    }

    // Serve static frontend assets from dist/
    if (url.origin === APP_ORIGIN) {
      const filePath = resolve("dist", url.pathname === "/" ? "index.html" : url.pathname.slice(1));
      if (!filePath.startsWith(resolve("dist") + "/") || !existsSync(filePath)) {
        return route.abort();
      }
      return route.fulfill({ path: filePath });
    }

    return route.abort();
  });

  await page.goto(APP_ORIGIN);
  await page.waitForLoadState("networkidle");

  // 1. Verify automatic failover from unreachable M1 node to Cloud Run fallback
  assert.ok(primaryAttempts >= 1, "Expected startup probe to attempt primary M1 host");
  assert.ok(fallbackHits >= 1, "Expected automatic failover to Cloud Run fallback host");
  console.log(`PASS automatic failover verified (primaryAttempts=${primaryAttempts}, fallbackHits=${fallbackHits})`);

  // 2. Verify curriculum track pill filtering (Pre-Uni vs University)
  const uniPill = page.getByRole("button", { name: /^University$/i }).first();
  if (await uniPill.count()) {
    await uniPill.click();
    await page.getByText("Linear Algebra (3D)").first().waitFor({ state: "visible" });
    const preUniPill = page.getByRole("button", { name: /^Pre-Uni$/i }).first();
    await preUniPill.click();
    console.log("PASS curriculum track pill filter toggles University and Pre-Uni modules");
  }

  // 3. Verify Step Verifier round-trip through Cloud Run fallback
  await page.getByText("Step Verifier", { exact: true }).first().click();
  const field = page.locator("math-field").first();
  await field.waitFor({ state: "visible" });
  await field.evaluate((el) => {
    el.setValue("x^x");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.getByText("Submit Final Answer", { exact: true }).first().click();
  await page.getByText("Ungraded · mastery unchanged").first().waitFor({ state: "visible" });
  console.log("PASS Step Verifier round-trip over Cloud Run fallback");

  // 4. Verify Exam Simulator generation over Cloud Run fallback
  await page.getByText("Exam Simulator", { exact: true }).first().click();
  await page.getByRole("button", { name: /^Start / }).first().click();
  await page.locator("math-field").first().waitFor({ state: "visible" });
  console.log("PASS Exam Simulator paper generation over Cloud Run fallback");

  assert.deepEqual(pageErrors, []);
} finally {
  await browser.close();
}
