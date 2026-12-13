# KMT-M1 · Mathematical Integrity

13 December 2026 · Local implementation complete, founder review pending · KMT-A-003. The [decision register](../AUTHORIZATIONS.md) supersedes only the pending D01/D02 dispositions in the accepted [M0 snapshot](../kmt-m0/README.md). Parent commit 9d8f36b17fa063bd2983004c36568a77cf55a13c. Branch kmt/m1-mathematical-integrity. No remote operation or release.

## Acceptance evidence

| Criterion | Result | Evidence |
|---|---|---|
| CAS-01 exact decisions | PASS | Removed the acceptance path based on small residuals and a finite sample. Exact decimal rationalization and symbolic identities. A nonzero polynomial through all five old sample points fails verification. |
| CAS-02 domains and solutions | PASS | Preserve equation sides, collect constraints before cancellation, compare expression domains and compare equation zero sets after original exclusions. The excluded root at 1 fails. A valid cancellation with solution 2 passes. |
| CA-01 singularities | PASS | Inversion, Joukowsky and Cayley poles yield null point/derivative values. A genuine critical point retains zero derivative and undefined rotation. Conjugate distortion has a defined point without a complex derivative. Inversion at 0.02 yields 50 and −2500 despite clipping. |
| CA-02 contour boundary | PASS | On-contour poles suppress the integral, even with another pole inside. Both sides of the near-boundary band, ordinary separated poles and cancellation are covered. |
| Structured responses and learning | PASS | Invalid syntax, unsupported and undefined results remain ungraded. Exam totals and BKT exclude them. A browser run verified scratchpad and six ungraded exam items, unchanged storage and recovery of a regular contour integral. |
| Regressions and builds | PASS | 22 existing plus 51 new backend tests, cold and warm. Two client tests, TypeScript and production build passed. Frontend lint remains unavailable. |
| Governance and preservation | PASS | KPMO-P017, native A-002 acceptance and A-003 execution. No M0 files edited. Existing founder cache excluded. |

## Supported scope and conventions

- Default variable domain is real. The API accepts domain=complex. The clients select complex for the complex-analysis module and complex-tagged problems. The verifier treats e, i and LaTeX pi as constants. Standalone decimal tokens are exact rationals. The parser requires complete sides, preserves equality even for tautologies, and recognizes a coordinate followed by a parenthesis starting with the same coordinate as multiplication, for example x(x−1).
- Domain checks cover supported arithmetic, denominator zeros, principal roots, natural logs and elementary functions. Zero raised to a nonpositive power is excluded. Unsupported branches, unresolved sets, variable powers without a proven positive base and many multivariable restrictions can yield indeterminate. Symbolic simplification acts on the supported domain. A finite witness can reject an identity. It cannot prove one. General symbolic completeness is unclaimed.
- Equation comparison uses the real or complex zero sets of residuals intersected with original domains. Matching residuals on identical domains and proven finite nonzero constant scaling supply sufficient shortcuts. General multivariate solving is outside this scope. Final isolated-variable and +C requirements remain separate presentation checks. Intermediate grading requires a previous line.
- is_equivalent is true only on acceptance. Consumers must inspect feedback_type before scoring. Only consistent correct, incorrect or misconception responses update eligible pre-university mastery records. Blank exams retain the prior missing-answer rule. Syntax errors, undefined inputs, indeterminate checks and failed network verification are excluded. The existing HTTP 408 behaviour remains.
- Complex coordinates are dimensionless [real, imaginary]. Rotation is in degrees when defined. point_status distinguishes regular, critical, singular, non_holomorphic and numeric_limit. Values are independent of the magnitude-25 grid cutoff. plot_clipped reports that cutoff. Plots omit clipped samples and split curves at gaps.
- Circles use positive counterclockwise orientation. Compare squared distances using the decimal representations of parsed coordinates. Exact contact yields undefined. A nonzero radial gap ≤1e−9 in coordinate units yields indeterminate. Both suppress theorem output and numeric integral fields. Outside that band, ordinary residues are rounded to five decimals. No principal value is inferred. Rounding before the request and floating-point range remain limitations.

## Test record

Fresh local archive of M0 plus the M1 files. macOS arm64, uv-managed CPython 3.15.2, SymPy 1.14.0, ANTLR 4.11.1, Node 26.13.0 and npm 11.20.0. No new project dependency. All fixtures are synthetic and self-reviewed. No independent certification, field evidence, live service or production authentication check.

| Directory and command | Exit | Observation |
|---|---:|---|
| backend · `uv venv --offline --python "$py" ../fresh-m1` then `uv pip install --offline --python ../fresh-m1/bin/python '.[dev]'` and `uv pip check --python ../fresh-m1/bin/python` | 0 each | 64 compatible packages from local cache. py denotes the existing uv-managed interpreter. |
| backend · `"$fresh" -m pytest -v --tb=short --durations=5` with a fresh PYTHONPYCACHEPREFIX, then repeated with the same cache and interpreter | 0, 0 | [Cold 73/73](evidence/cold.txt) and [warm 73/73](evidence/warm.txt). fresh denotes the absolute fresh-m1/bin/python path. Starlette TestClient deprecation remains. |
| backend · `ruff check app/cas/{parser,equivalence}.py app/api/v1/{complex_analysis,verify}.py tests/test_integrity.py` | 0 | Changed Python files passed after import ordering and nested condition cleanup. |
| frontend · `node --test tests/integrity.test.mjs`, `./node_modules/.bin/tsc -b --force`, `npm run build` | 0 each | [Client evidence](evidence/client.txt). Copied isolated M0 lockfile install. 66 precache entries, 2,982.44 KiB. Main bundle 1,924.66 kB, size warning retained. |
| frontend · `VITE_CAS_SERVER_URL='' npm run build` then `NODE_PATH="$tools/node_modules" KMT_PYTHON="$py" node tests/integrity.browser.mjs` | 0 each | Headless Chrome, temporary playwright-core 1.65.1 under tools, intercepted assets and local TestClient requests. Service workers disabled for this test. No live routing or PWA validation. |
| frontend · `npm run lint` | 127 | ESLint still unavailable. KM-06 remains open. |

### Implementation observations and remaining risk

The initial targeted run passed 49/50. The parser classified x(x−1) as a function call. The corrected product case and all controls passed. Initial browser runs caught a misleading scratchpad heading and premature grading of unsupported input against an equation. Both were corrected and the browser run passed.

An initial cold run failed the original surd test with HTTP 408 (71/72). The warm run passed 72/72. Import profiling showed lazy loading of the ANTLR parser and scientific dependencies. The verifier now checks parser readiness at import before timed requests. It requires a compatible runtime at startup. The configured deadline was unchanged. Final runs include one further test covering presentation and ungraded precedence. They do not prove a general latency guarantee or establish the sole cause of the earlier timeout.

All [M0 operational risks](../kmt-m0/risks.md) and D03–D06 carry forward. The unpinned container recipe, source exposure, unavailable lint, unverified browser offline behavior and SEC-01 remain open. No worker changes, deployment, licensing, Actions or M2 execution. The M0 observation script targets the historical implementation and remains preserved with that baseline. Use [the M1 suite](../../backend/tests/test_integrity.py) for current assertions.
