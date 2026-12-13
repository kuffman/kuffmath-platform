# KuffMath — Mathematics Workbench

Full-stack **Pre-University & University STEM Mathematics Workbench** pairing an interactive **2D/3D visual laboratory** (React + TypeScript + Vite + Mafs + Three.js + KaTeX) with a **SymPy Computer Algebra System (CAS)** backend (FastAPI + SymPy).

## Core Capabilities

### 1. Pre-University Syllabus (Modules 1–8)
* **Interactive 2D Visual Labs (Mafs):** Function Transformations, Unit Circle & Trigonometric Waves, and Differential Calculus Secant-to-Tangent Limit Explorer.
* **Symbolic Step Verifier:** Multi-line LaTeX scratchpad powered by SymPy equivalence checking, misconception detection, and counterexample generation.
* **Timed Exam Simulator & BKT Mastery Dashboard:** Procedural exam generator across all 8 modules backed by local Bayesian Knowledge Tracing (BKT) readiness analytics.

### 2. University STEM Suite
* **3D Linear Algebra Lab (Three.js + SymPy):** Real-time 3x3 unit-cube transformation, determinant volume scaling, RREF, rank, nullity, and real eigenvector axes.
* **3D Multivariable Calculus Lab (Three.js + SymPy):** Parametric z = f(x, y) surface mesh, partial derivatives, gradient vector, tangent plane, and Hessian second-derivative classification.
* **Differential Equations & 2D Vector Fields Lab (Mafs + SymPy):** First-order ODE slope fields with RK4 trajectories, symbolic dsolve solutions, and 2D vector field divergence and scalar curl diagnostics.

### 3. Offline PWA Support
* Configured via vite-plugin-pwa and Workbox to precache all UI bundles, KaTeX math fonts, Mafs, and Three.js modules for offline lab and mastery access while routing live CAS requests over Tailscale (KuffTech-M1-Server at 100.127.135.57:8000).

## Quick Start

### Backend (FastAPI + SymPy)

    cd backend
    python3 -m venv .venv
    source .venv/bin/activate
    pip install fastapi uvicorn sympy pydantic pydantic-settings antlr4-python3-runtime pytest
    pytest -v
    uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2

### Frontend (Dev & Offline PWA Build)

    cd frontend
    npm install
    npm run dev
    npm run build
    npm run preview
