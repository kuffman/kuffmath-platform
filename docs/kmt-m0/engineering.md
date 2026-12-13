# Engineering baseline · KMT-E01 and KMT-E02

Captured 13 December 2026 UTC. Logical paths keep workstation identifiers, temporary names and service locations out of the evidence. Source is the reviewed revision. The local documentation commit is its direct child.

## KMT-E01 · Source and preservation

Origin fetch and push URL https://github.com/kuffman/kuffmath-platform.git. Initial branch main tracked origin/main. HEAD, origin/main, GitHub main and the reviewed revision all equal **0ffdfcd7385f81bc332d1a570472e928ad283fcf**. No additional local checkpoint, project instructions or milestone record appeared in the source inventory. README.md was the only tracked Markdown document. KPMO had no matching manifest. Global instructions and KMT-A-001 govern this baseline.

At entry, the sole working change was an unstaged tracked Firebase hosting cache, 67 insertions and 67 deletions. SHA-256 before and after branching was eb1aade424fad3e829f79ef2941c066720f9efe9944208856c625903027df194. No changes were staged. The local branch kmt/m0-engineering-baseline retained that working change. No reset, stash, regeneration, push or remote change. Tests used a git archive and temporary environments, excluding founder edits and generated local state.

| Commands at checkout, exit 0 each | Evidence |
|---|---|
| `git remote -v`, `git status --short --branch`, `git branch -avv`, `git log -1 --format='%H %cs %s'` | Origin and initial state above |
| `git rev-list --left-right --count 0ffdfcd7385f81bc332d1a570472e928ad283fcf...HEAD`, `git ls-files`, `git diff --stat`, `git diff --cached --quiet`, `shasum -a 256 .firebase/*.cache` | 0 left and 0 right, 64 tracked files and cache-only diff |
| `gh api repos/kuffman/kuffmath-platform/branches/main --jq '{sha:.commit.sha,protected:.protected}'` | Initial sandbox connection exit 1. Read-only retry exit 0, matching SHA and protected=false |
| `gh api repos/kuffman/kuffmath-platform --jq '{visibility,license:.license.spdx_id,default_branch}'`, `gh api repos/kuffman/kuffmath-platform/actions/workflows --jq '.total_count'` | public, null, main and 0 |
| `git archive HEAD \| tar -xf - -C "$scratch"`, `git switch -c kmt/m0-engineering-baseline` | Snapshot taken before switching. No second checkout. |

### Inventory

- Backend package kuffmath-cas-backend 0.1.0, Python ≥3.12 and setuptools. app/main.py declares API 1.0.0. Health plus eight POST paths across verify, generation/exams, matrices, multivariable, ODE/fields, Fourier/PDE and complex analysis. app/cas contains parser, equivalence and misconception logic. app/core/config.py defines settings. See the [capability register](mathematics.md) for individual routes and seven test modules.
- Backend direct requirements in pyproject.toml cover FastAPI, Uvicorn, Pydantic/settings, SymPy, ANTLR, NumPy, SciPy, Redis and Firebase Admin. Development extras include pytest, httpx and Ruff. Declarations alone do not establish a running datastore or identity service. ANTLR is pinned to 4.11.1. Remaining direct runtime requirements are lower bounds.
- Frontend kuffmath-web 0.1.0 uses React, TypeScript, Vite, KaTeX/MathLive, mathjs, Mafs, Three/Fiber/Drei, icons, Firebase and PWA tooling. src/App.tsx and main.tsx compose three pre-university and five university labs, scratchpad, exam, mastery dashboard, legal footer, math rendering/input, BKT, API client and types. No frontend test files, test script, ESLint config or ESLint direct dependency found.
- Delivery files include backend/Dockerfile (Python 3.12 slim, separate unpinned subset, two Uvicorn workers), docker-compose.yml, firebase.json, .firebaserc, frontend/.env.production, vite.config.ts, manifest generation and public SVG. Root setup helper and two generated tracked files warrant review. See [operations register](risks.md).

## KMT-E02 · Environment and reproducible commands

`uname -sm`, `sw_vers`, `uv --version`, `mise current node`, `node -v`, `npm -v` all exited 0. Darwin arm64, macOS 27.2.1 (26B131), uv 0.13.14, mise Node 26.13.0, npm 11.20.0. Existing isolated backend/.venv points to uv-managed CPython 3.15.2. FastAPI 0.168.0, SymPy 1.14.0, NumPy 2.5.5, SciPy 1.18.1, ANTLR 4.11.1, Pydantic 2.14.4, pytest 9.2.0. TypeScript 5.9.3, Vite 6.4.6, vite-plugin-pwa 0.21.2, React and React DOM 19.3.1.

[Existing Python freeze excluding editable package](evidence/python-versions.txt) · [frontend direct versions](evidence/frontend-versions.txt) · [four pytest transcripts](evidence/pytest.txt). These are observations, not replacement dependency specifications.

For replay, set `py="$PWD/backend/.venv/bin/python"` at checkout and `scratch=$(mktemp -d)`. Archive the reviewed revision as above using its full SHA in place of HEAD after branching. Copy this report's evidence directory to the corresponding scratch path for the probes. All offsets below start at the extracted root. The probe script is separate from the original suite.

### Backend · from scratch/backend

| Exact command | Exit | Result |
|---|---:|---|
| `"$py" -V` | 0 | Python 3.15.2 |
| `uv pip freeze --python "$py" --exclude-editable` and `uv pip check --python "$py"` | 2 then 0 each | Cache lock initially sandbox-blocked. Retry checked 65 packages, compatible. |
| Startup command below | 0 | ASGI lifespan, import, health 200, status ok, engine sympy, nine OpenAPI paths. No listener or external service. |
| `"$py" -m pytest -v --tb=short` | 0 | Existing environment, 22 passed in 3.76 s. |
| `uv venv --offline --python "$py" ../replay` | 2 then 0 | Cache lock blocked first attempt. Fresh Python 3.15.2 environment created. |
| `uv pip install --offline --python ../replay/bin/python '.[dev]'` | 2 then 1 | Lock restriction followed by uncached ANTLR. Offline installation not established. |
| `uv pip install --python ../replay/bin/python '.[dev]'` | 0 | Clean online install, 64 packages including project. uv warned about normalizing a version specifier. |
| `uv --no-cache pip check --python ../replay/bin/python` | 0 | All 64 compatible. Sorted third-party versions matched the existing environment excluding installer pip. No backend lock for future resolutions. |
| `../replay/bin/python -m pytest -v --tb=short` | **1** | First clean run, 21 passed and 1 failed in 9.87 s. test_rationalized_vs_unrationalized_surd expected 200, received 408 at test_equivalence.py:15. |
| `"$replay" -m pytest -v --tb=short --durations=3` | 0 | With replay set to the absolute path of ../replay/bin/python, 22 passed in 1.31 s. Surd call 0.14 s. |
| `PYTHONPYCACHEPREFIX="$PWD/../bytecode" "$replay" -m pytest -q tests/test_equivalence.py::test_rationalized_vs_unrationalized_surd --tb=short --durations=1` | 0 | New bytecode cache, 1 passed in 2.41 s, call 0.68 s. |
| `PYTHONPATH=. "$py" ../docs/kmt-m0/evidence/probes.py` and `PYTHONPATH=. ../replay/bin/python ../docs/kmt-m0/evidence/probes.py` | 0 each | Captured JSON byte-identical by cmp, exit 0. [Interpretation](mathematics.md). |

```sh
"$py" -c 'from app.main import app
from fastapi.testclient import TestClient
with TestClient(app) as client:
    response=client.get("/health")
    print(response.status_code,response.json(),len(app.openapi()["paths"]))
    assert response.status_code==200 and response.json()["status"]=="ok"'
```

The surd failure was an HTTP deadline response before mathematical assertions. Its cause remains unresolved. First-use cost is plausible but the separate cache test did not reproduce it. The relative interpreter path also emitted prefix warnings. All pytest runs reported Starlette's httpx TestClient deprecation. No regression test, timeout setting on disk or dependency declaration was changed. Successful parsing of surds, trig and generated targets establishes compatibility for those cases only. Random generator draws are not replayable from the original tests.

### Frontend · from scratch/frontend, then scratch/fresh

| Exact command | Exit | Result |
|---|---:|---|
| `shasum -a 256 package-lock.json` before and after installs | 0 | 066063d306ed7570636bf4e76f2e4f2d3fd39e50950f1064aa2adf5df22f2deb unchanged |
| `npm ci --offline --ignore-scripts --no-audit --no-fund` | 1 | Missing cached react-dom registry response. |
| `npm ls --depth=0`, `./node_modules/.bin/tsc -b --force`, `npm run build`, `npm run lint` using linked existing modules | 0, 0, 1, 127 | Vite could not write a temporary config under the protected module path. ESLint unavailable. |
| `npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=1` in fresh directory with copied package.json and package-lock.json | 0 | 505 packages. React/DOM 19 outside use-resize-observer 9.1.0 peer range via Mafs. glob 11.1.0 deprecation warning. Installation scripts disabled. |
| `cp -R ../frontend/{src,public,index.html,tsconfig.json,vite.config.ts,.env.production} .`, `npm ls --depth=0`, `./node_modules/.bin/tsc -b --force` | 0 each | Omitted tracked build metadata. Direct versions matched existing modules. Strict type check passed. |
| `npm run build` | 0 | tsc -b and Vite transformed 1,615 modules. Main JS 1,923.28 kB, gzip 532.94 kB, above 500 kB warning threshold. generateSW emitted sw.js and workbox-aeb6ecaf.js, 66 precached entries totalling 2,981.06 KiB. |
| `npm run lint` | **127** | eslint executable missing again in isolated install. No lint verdict. |

Static worker inspection confirmed exclusion of API/health from navigation fallback and a GET NetworkOnly route. Browser offline behavior, container build, hosted CI, production routing and advisory scans were outside this baseline's executed checks.
