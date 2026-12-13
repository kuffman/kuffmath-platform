# Remediation backlog and roadmap · KMT-E05

Planning estimates in engineer-days for one contributor, including focused tests and documentation. Excludes independent review, approvals, procurement and field studies. Dependencies indicate required inputs, with slices explicitly identified. All records are proposed. None authorizes implementation.

| ID and priority | Work and evidence | Depends on | Days | Proposed acceptance |
|---|---|---|---:|---|
| KM-01 P0 | Symbolic equivalence correctness. CAS-01/02, residual scaling. | KM-05 fixtures, KM-09 result vocabulary | 6–10 | No sample-only exact verdicts. Preserve original exclusions and compare solution sets in supported domains. All counterexamples and valid controls pass. |
| KM-02 P0 | Complex singularity and contour correctness. CA-01/02, clipping of 50. | KM-05 fixtures, KM-09 result vocabulary | 4–7 | Separate undefined, non-holomorphic, critical, clipped and regular values. No ordinary integral through a pole. Verify boundaries on both sides and client rendering. |
| KM-03 P0 | Security and access boundary. R01–03, R05, R09. | D03 audience and exposure decision | 6–12 | Enforce documented roles, target provenance and approved origins. Reject invalid inputs before dispatch. Private deployment references reviewed and removed from distributable artifacts where required. |
| KM-04 P0 | Computational resource isolation. SEC-01, R03–04 and fresh-install 408. | D03 budget, KM-09 error model | 7–12 | Bounded jobs, queue, memory and concurrency. Demonstrate termination, cleanup, health responsiveness and successful follow-up under benign timeout fixtures. Track cold-start latency separately. |
| KM-05 P0 | Mathematical validation framework. 22 tests miss four math defects. | D02 domain specification | 5–9 | Start with counterexamples and controls. Extend to every register row with versioned independent oracles, conditions, seeds, tolerances, provenance and review status. |
| KM-06 P1 | Reproducible builds and quality gates. R06–07, R10, lint 127. | D04 tooling policy | 3–6 | Locked backend and aligned image recipe. Clean installs, cold/warm tests, type check, lint and PWA build pass twice without tracked drift. Resolve or document peer warnings. |
| KM-07 P1 | Deterministic question generation. Random templates, unused difficulty and inconsistent pools. | KM-05, KM-01 | 4–7 | Versioned seed replay and explicit difficulty/pool selection. Verify every template against separate answer keys and report duplicates. |
| KM-08 P1 | Matrix and ODE robustness. First eigenvector, first solution branch and circle thresholds. | KM-05, KM-09 | 5–9 | Meet matrix residual and ODE convergence criteria in the register including degeneracies, singular ICs and both circle branches. |
| KM-09 P1 | Structured mathematical errors. Binary verifier, placeholder zeros and broad solver catches. | D02 semantics | 3–5 | Define typed invalid, undefined, indeterminate, unsupported and timeout responses. Client distinguishes each from an incorrect answer. No mastery update on inconclusive results. |
| KM-10 P1 | Licensing and IP governance. R11. | D05 rights evidence | 2–5 | Rights and attribution inventory reconciled with terms and distribution plan. Record founder disposition without automatic licence changes. |
| KM-11 P1 | Frontend testing and accessibility. No test script, math input and graphical labs, R08. | KM-06, KM-09 | 5–9 | Run local component and browser tests for verification, exams, mastery reset and offline states. Review focus order, keyboard operation, labels and nonvisual equivalents. |
| KM-12 P1 | Mathematical service-layer architecture. Analysis functions and transport share route files. | KM-05, KM-09, D06 if architecture changes | 5–10 | Document boundaries and compare before/after results on versioned fixtures. Keep transport tests and independent kernel tests, with parity except approved corrections. |
| KM-13 P1 | Technical documentation. README omits later labs, differs from dependency metadata and contains infrastructure details. | KM-03, KM-06 | 2–4 | Sanitized setup works in a clean environment. Document all labs, math conventions, errors, offline limits and operator recovery. |
| KM-14 P2 | Visualization performance. 1,923.28 kB JS chunk and interactive 3D labs. | KM-11 and device targets | 4–8 | Record baseline load/frame traces for agreed devices. Meet agreed budgets on identical scenes with math and accessibility parity. |
| KM-15 P2 | Mastery analytics calibration. Fixed BKT rates and local state, R09. | KM-01, KM-07, D05 data permission | 5–10 | Match independent update tables, verify persistence and report held-out calibration with uncertainty against an agreed baseline before predictive use. |
| KM-16 P2 | Curriculum expansion. Finite preset catalogue and unmapped breadth. | KM-05, KM-07 and approved syllabus | 5–10 per unit | Map objectives to prerequisites, reviewed examples, accessible activities and independently checked answers. |
| KM-17 P2 | Research reproducibility and exports. No experiment export contract found. | KM-05, KM-07, D05 | 4–8 | Round-trip sanitized examples with schema, version, units, domains, seed, tolerances and checksums. Reject incompatible imports explicitly. |
| KM-18 P3 | KuffTech Suites integration. Branding observed, no verified exchange contract. | KM-03, KM-10, KM-17, D06 | 5–12 | Approve contract and trust boundary before integration. Demonstrate synthetic sender/receiver parity, rejection and revocation with no live data. |

## Development roadmap

| Stage | Status | Proposed work and exit evidence |
|---|---|---|
| KMT-M0 Engineering Baseline | Authorized under KMT-A-001, review pending | Preserve source, record build and test outcomes, investigate five findings and stage intake. |
| KMT-M1 Mathematical Integrity | Proposed | KM-05 initial fixtures, KM-09 minimal states, KM-01 and KM-02. Replay positive and negative controls from API through UI and compare existing tests. |
| KMT-M2 Security and Computational Isolation | Proposed | KM-03/04, operational errors and KM-06 local reproducibility. Verify access, termination, cold starts and recovery in isolation. |
| KMT-M3 Scientific Validation | Proposed | Extend KM-05, KM-08 and approved KM-12 boundaries. Review analytic benchmarks independently. Define KM-17 evidence format. |
| KMT-M4 Learning and Assessment Engine | Proposed | KM-07/15 and scoped KM-16. Verify reproducibility, assessment policy and calibration limits. |
| KMT-M5 Usability and Performance | Proposed | KM-11/14. Demonstrate accessibility, connectivity recovery and performance on selected devices. |
| KMT-M6 Release Readiness | Proposed | Close KM-06/10/13/17, review residual risks, rights and rollback. Evaluate KM-18 separately if requested. No implied release or integration approval. |

P0 access and isolation issues remain open throughout M1. Keep mathematical work local. Any live exposure decision belongs to the founder independently of this sequence.
