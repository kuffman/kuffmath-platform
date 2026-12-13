# KuffMath Platform · KMT-M0 completion and acceptance report

**Recommendation — accept the engineering baseline for planning.** Founder review is pending. The evidence establishes the starting point and reproduces all five concerns. Mathematical integrity, production safety and release readiness remain open.

13 December 2026 · Owner and authorizing authority Opoku Kuffour, Founder and Programme Director · Oversight KuffTech Programme Management Office · Prepared by Codex, local self-review.

## Project and evidence index

KMT is a school and university mathematics workbench with a FastAPI/SymPy verification and analysis service, React visual labs, procedural assessments and local mastery tracking. The project manifest doubles as the sanitized intake in the KPMO Project Status Reports folder, file KMT-M0-intake.json. KMT is the native identifier and provisional intake key pending portfolio reconciliation. No central portfolio ID, parent link, integration mandate or acceptance is inferred from branding.

| ID | Record and principal finding |
|---|---|
| KMT-E01 | [Repository and inventory](engineering.md). Local main, origin/main and GitHub main matched reviewed SHA 0ffdfcd7385f81bc332d1a570472e928ad283fcf. One pre-existing unstaged cache change preserved. |
| KMT-E02 | [Commands and build evidence](engineering.md). Existing Python environment 22/22. Fresh environment 21/22 with a 408, then 22/22 unchanged. Frontend clean install, TypeScript and PWA build passed. Lint could not run. |
| KMT-E03 | [Mathematical register](mathematics.md) and [probe results](evidence/observations.json). Sampling and domain loss caused false acceptance. Inversion returned false zeros. A contour through a pole produced a finite answer. A timed-out worker continued. |
| KMT-E04 | [Security and operations](risks.md). Application access, infrastructure disclosure and computation boundaries require P0 attention. GitHub shows public, unprotected main and zero workflows. Actual deployed exposure is unknown. |
| KMT-E05 | [Prioritized backlog and roadmap](backlog.md). Five P0, eight P1, four P2 and one P3 improvement. |
| KMT-E06 | This report, the decision register below and the associated local KPMO intake. Repository evidence is scoped to the first documentation commit on kmt/m0-engineering-baseline above the reviewed source. |

Only docs/kmt-m0 was added locally to the repository. The evidence script uses finite local inputs and a temporary in-process stub. No production or original test files changed. No deployment, push, merge, workflow activation, access, licence or unrelated portfolio changes. No paid services or additional agents. The intake is staged for review outside the active portfolio.

## Acceptance assessment

PASS means the requested baseline evidence is available. It conveys no product approval.

| KMT-M0 criterion | Assessment | Evidence |
|---|---|---|
| Repository and source revision verified | PASS | E01, exact match |
| Founder work preserved | PASS | E01, cache digest and scoped commit |
| Backend and frontend outcomes recorded | PASS | E02, including offline misses and lint exit 127 |
| Existing test results captured faithfully | PASS | E02, failure retained alongside diagnostics |
| Critical findings investigated | PASS | E03, five reproduced |
| Capabilities and limitations documented | PASS | E03, 13 rows with proposed reference checks |
| Risks and decisions recorded | PASS | E04 and E06 |
| Prioritized remediation backlog | PASS | E05, KM-01 through KM-18 |
| Governance records prepared | PASS | E05 and E06 |
| Sanitized machine-readable intake available | PASS | KMT-M0-intake.json, schema v1, staged only |
| Deviations and unresolved blockers disclosed | PASS | E02–04 and limitations below |

**Product checks.** Regression repeatability is PARTIAL. The 408 cause is unresolved. Frontend lint execution is BLOCKED by missing tooling. All five defect probes FAIL their desired correctness or termination property. Clean online builds succeeded with the recorded constraints. Offline dependency installation was unsuccessful in the available caches. No blocker remains to recording this baseline.

**Limits.** The service was started in an ASGI test lifespan. No actual network listener, Docker image, deployed access controls, browser offline transition, advisory coverage, legal title or educational outcomes were verified. The reference calculations are local synthetic checks. Independent mathematical review remains outstanding.

## Decision and authorization register

| ID | Authority and status | Scope or decision |
|---|---|---|
| KMT-A-001 | Opoku Kuffour · authorized 13 Dec 2026 | KMT-M0 only. Local inspection, builds, tests, bounded examples, governance records, branch and evidence commit. Excludes production changes, deployment, remote writes, visibility changes, hosted automation, licensing, cost and subsequent milestones. |
| D01 | Founder · pending | Accept or return this baseline and reconcile the staged project identity with KPMO. |
| D02 | Founder · pending | Decide whether to authorize M1 separately. Proposed default is exact equality with original domains preserved, explicit real/complex context, separate solution and presentation checks and an indeterminate outcome for unproved claims. |
| D03 | Founder · pending | Confirm intended users, trusted grading, public source and service exposure, origin policy and computation budgets. Decide whether current infrastructure disclosures require separate action. |
| D04 | Founder · pending | Decide branch review and hosted CI policy. Local checks can form the initial quality baseline. |
| D05 | Founder · pending | Confirm rights, permitted distribution, third-party notices, retention and permissible calibration data. No licence selected. |
| D06 | Founder · deferred | Decide future architecture and Suites integration only against a separate proposal. |

## Recommended KMT-M1 scope

Begin only under a new authorization. Convert CAS-01/02 and CA-01/02 to expected-correctness regressions with controls. Require evidence of identity before exact acceptance, retain original exclusions and compare equation solutions explicitly within supported domains. Distinguish singularities, genuine critical points, clipping and contour-boundary cases in the API and UI. Prevent indeterminate results from changing mastery. Run the existing suite and new cases from cold and warm environments. Keep worker isolation and access remediation in M2 unless separately directed.
