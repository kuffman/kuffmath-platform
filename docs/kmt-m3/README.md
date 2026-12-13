# KMT-M3 · Independent scientific validation and engineering reproducibility

13 December 2026 · Local candidate from 860f86445f785b1efc723063d3c1c48583c8228f · KMT-A-006 accepts M2 for local scope only. KMT-A-007 authorizes M3. **Incomplete pending local Linux evidence.** KPMO-P017 / R14. The prior remote authorization discrepancy, R01–R11 and all release restrictions remain open.

The instruction listed eleven workstreams without a separate enumerated fifteen-criterion checklist. The following maps those workstreams and preservation requirements into fifteen checks for this report. Independence refers to the reference methods. This is synthetic self-verification, without an independent reviewer, student data, field validation or production approval.

| # | Check | Outcome | Evidence |
|---|---|---|---|
| 1 | Governance and baseline preservation | PASS | M2 parent and accepted tests preserved. Native and central decisions recorded. |
| 2 | Python resolution and frozen install | PASS | uv 0.13.14, Python 3.15.2 macOS arm64, 69 lock resolutions and 67 installed packages checked. |
| 3 | Frontend quality and repeatability | PASS | Clean lockfile install with lifecycle scripts disabled, ESLint 10 on source and Vite config, TypeScript and production bundle. Fixed mathematical escape sequences. |
| 4 | Independent benchmark infrastructure | PASS | Executable reference tests, frozen input-only prompts, explicit tolerances and seed. |
| 5 | Symbolic and equation domains | PASS | Seven hand-derived cases including opposite real and complex verdicts, holes, repeated roots and a sign counterexample. |
| 6 | Matrix spectrum and conditioning | PASS | Hand determinants, numerical SVD ranks, eigenvalues, unit length and scaled residual under 2e−5 for five-decimal vectors. Singular, ill-conditioned, symmetric and defective examples. |
| 7 | Multivariable derivatives | PASS | Four surfaces at (0.6,−0.3). Central differences h=1e−4. Absolute gradient error below 1e−8, Hessian determinant below 5e−7 allowing rounding in second differences. |
| 8 | Analytical ODEs | PASS | Four fixed initial-value solutions checked against closed forms. Central differences on the analytic curves compared to returned slopes at three points within 1e−8. Formula strings are version-sensitive. |
| 9 | Numerical convergence | PASS | Actual browser RK4 kernel extracted unchanged. On y′=y with y(0)=1 endpoint errors at 8,16,32,64 steps were 4.984e−6, 3.281e−7, 2.105e−8 and 1.333e−9. Successive ratios between 14 and 17. |
| 10 | Fourier coefficients and power | PASS | Independent quadrature of five profiles over [−π,π], 12 harmonics. Absolute coefficient tolerance 5.1e−7, power tolerance 6e−7. |
| 11 | PDE invariants | PASS | Four presets, 12 modes at t=0,0.2,0.9. Piecewise quadrature, zero endpoints and 161-node grids within 1.2e−5. Heat norm decreases. Wave energy uses returned displacement coefficients plus analytic velocity, tolerance 5e−5. No claim of a measured velocity field. |
| 12 | Complex integrals | PASS | Direct counterclockwise periodic quadrature with 512 nodes on four regular circles, absolute error below 8e−6 against rounded complex values. Existing pole tests preserved. |
| 13 | Generated questions | PASS | All 13 modules at seed 42. Match exact prompt fixtures and separate manually derived answer keys. One sampled question per module, not exhaustive template coverage. |
| 14 | Bounded Linux security tests | BLOCKED | Docker executable links point to an absent binary. Empty Docker.app directory, no local engine socket. Launcher syntax passed, runtime preflight exited 2. No Linux execution or container security claim. |
| 15 | Integrated regressions and evidence | PASS | 106 existing plus 45 new backend checks passed. Four Node tests passed. Intercepted Chrome checks passed for poles, contour recovery and ungraded scratchpad and exam results. |

## Defect corrected

The first independent spectrum run failed. For rows [1,1], [1,1.00000001] the previous heuristic rationalization discarded the perturbation, producing rank 1 and determinant zero. Converting the decimal representation of each validated float directly to a rational preserves the difference. Rank is 2, determinant 1e−8 and the independent condition number lies between 3.9e8 and 4.1e8. A right-hand-side change of norm 1e−8 produces a solution change exceeding 1. Conversion cannot recover digits already lost in JSON float decoding. Invertibility alone does not imply stability.

## Replay

All spatial variables and time are dimensionless teaching coordinates. Angles in the references are radians. Real domains are the default except explicit complex fixtures. The plucked wave uses unit height at π/3. PDE comparisons are to the same finite truncation, with allowance for six-decimal coefficients and five-decimal grid rounding. The scientific tests call production kernels directly. The preserved API regressions exercise authentication and process isolation.

From backend run the following commands with uv-managed Python.

```sh
uv lock --check
uv sync --frozen --extra dev
uv pip check
.venv/bin/python -m pytest -v --tb=short --durations=5
.venv/bin/python -m pytest -q tests/test_scientific.py
```

[Combined transcript](pytest.txt) · [Scientific cases](../../backend/tests/test_scientific.py) · [Question fixtures](../../backend/tests/seed42.json). Combined run passed 151 in 83.44 s. Subsequent import ordering and explicit loop binding in quadrature callbacks were checked by the focused suite. Timings are machine-specific.

From frontend use mise Node 26.13.0 and npm 11.20.0.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run lint
npm test
npm run build
KMT_PYTHON="$(cd ../backend && pwd)/.venv/bin/python" npm run test:e2e
```

Installed Chrome is required for the intercepted browser checks. Historical failover tests remain simulations only. The production build emitted 66 precache entries and warned about a 1,930.39 kB entry chunk. React peer and deprecated transitive package warnings persist. No dependency advisory or offline service-worker certification.

On a usable local Docker Engine, build the validation-only image from backend with the frozen lock and then run the local-socket launcher. The image build requires registry access. The test container has networking disabled, read-only storage, no capabilities or published ports, non-root execution, a 120 s deadline, 768 MiB memory, two CPUs and 64 PIDs. The image tags have not been resolved or verified here. No changes were made to the production image recipe.

```sh
docker build -f Dockerfile.validation -t kmt-validation:m3 .
sh validate-linux.sh
```

Retain the Linux test transcript before M3 acceptance. No M4 activity is authorized.
