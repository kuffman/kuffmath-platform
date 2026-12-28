import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RotateCcw, CheckCircle2, Target } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { analyzeMultivarSurface } from "@/services/casApi";
import type { MultivarAnalyzeResponse, MultivarSurfaceId } from "@/types/math";

interface SurfaceConfig {
  id: MultivarSurfaceId;
  label: string;
  formulaLatex: string;
  evalZ: (x: number, y: number) => number;
  evalGrad: (x: number, y: number) => [number, number];
}

const SURFACES: Record<MultivarSurfaceId, SurfaceConfig> = {
  paraboloid: {
    id: "paraboloid",
    label: "Elliptic Paraboloid",
    formulaLatex: "f(x, y) = \\frac{1}{3}(x^2 + y^2) - 1",
    evalZ: (x, y) => (x * x + y * y) / 3 - 1,
    evalGrad: (x, y) => [(2 * x) / 3, (2 * y) / 3],
  },
  saddle: {
    id: "saddle",
    label: "Hyperbolic Saddle",
    formulaLatex: "f(x, y) = \\frac{1}{3}(x^2 - y^2)",
    evalZ: (x, y) => (x * x - y * y) / 3,
    evalGrad: (x, y) => [(2 * x) / 3, (-2 * y) / 3],
  },
  gaussian: {
    id: "gaussian",
    label: "Gaussian Potential Peak",
    formulaLatex: "f(x, y) = 2e^{-(x^2 + y^2)/2}",
    evalZ: (x, y) => 2 * Math.exp(-0.5 * (x * x + y * y)),
    evalGrad: (x, y) => {
      const g = 2 * Math.exp(-0.5 * (x * x + y * y));
      return [-x * g, -y * g];
    },
  },
  wave: {
    id: "wave",
    label: "Standing Wave Field",
    formulaLatex: "f(x, y) = \\sin(x)\\cos(y)",
    evalZ: (x, y) => Math.sin(x) * Math.cos(y),
    evalGrad: (x, y) => [Math.cos(x) * Math.cos(y), -Math.sin(x) * Math.sin(y)],
  },
};

function toThree(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, z, -y);
}

interface MultivarChallenge {
  title: string;
  surfaceId: MultivarSurfaceId;
  goalLatex: string;
  checkSolved: (x0: number, y0: number, analysis: MultivarAnalyzeResponse | null) => boolean;
  hint: string;
}

const MULTIVAR_CHALLENGES: MultivarChallenge[] = [
  {
    title: "Challenge 1: Locate the Global Minimum (Stationary Point)",
    surfaceId: "paraboloid",
    goalLatex: "\\nabla f(x_0, y_0) = \\mathbf{0} \\quad \\text{with} \\quad D > 0,\\; f_{xx} > 0",
    checkSolved: (x0, y0) => Math.abs(x0) < 0.05 && Math.abs(y0) < 0.05,
    hint: "Slide both x₀ and y₀ to 0.00 at the bottom of the elliptic paraboloid bowl.",
  },
  {
    title: "Challenge 2: Balance on the Hyperbolic Saddle Point",
    surfaceId: "saddle",
    goalLatex: "\\nabla f(x_0, y_0) = \\mathbf{0} \\quad \\text{with} \\quad D = f_{xx}f_{yy} - f_{xy}^2 < 0",
    checkSolved: (x0, y0) => Math.abs(x0) < 0.05 && Math.abs(y0) < 0.05,
    hint: "Set x₀ = 0.00 and y₀ = 0.00 on the Hyperbolic Saddle to inspect a critical point where D < 0.",
  },
  {
    title: "Challenge 3: Climb to the Gaussian Summit",
    surfaceId: "gaussian",
    goalLatex: "f(x_0, y_0) = 2 \\quad \\text{and} \\quad \\|\\nabla f\\| = 0",
    checkSolved: (x0, y0) => Math.abs(x0) < 0.05 && Math.abs(y0) < 0.05,
    hint: "Move (x₀, y₀) to (0, 0) where the Gaussian bell reaches its local maximum z = 2.",
  },
];

export function Multivariable3DLab() {
  const [surfaceId, setSurfaceId] = useState<MultivarSurfaceId>("paraboloid");
  const [x0, setX0] = useState<number>(1.0);
  const [y0, setY0] = useState<number>(0.75);
  const [showTangentPlane, setShowTangentPlane] = useState<boolean>(true);
  const [showNormal, setShowNormal] = useState<boolean>(true);
  const [showLevelSlice, setShowLevelSlice] = useState<boolean>(true);

  const [analysis, setAnalysis] = useState<MultivarAnalyzeResponse | null>(null);
  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      analyzeMultivarSurface(surfaceId, x0, y0)
        .then((res) => {
          if (!cancelled) setAnalysis(res);
        })
        .catch(() => {
          if (!cancelled) setAnalysis(null);
        });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [surfaceId, x0, y0]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = 430;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0f172a");

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4.4, 3.6, 4.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;

    const grid = new THREE.GridHelper(5, 10, 0x334155, 0x1e293b);
    scene.add(grid);

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(4, 8, 5);
    scene.add(dirLight);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    sceneGroupRef.current = dynamicGroup;

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const group = sceneGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    const cfg = SURFACES[surfaceId];
    const domain = 2.4;
    const segs = 48;

    // 1. Scalar Surface Mesh z = f(x, y) with height-mapped vertex colors
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    for (let iy = 0; iy <= segs; iy++) {
      const y = -domain + (2 * domain * iy) / segs;
      for (let ix = 0; ix <= segs; ix++) {
        const x = -domain + (2 * domain * ix) / segs;
        const z = cfg.evalZ(x, y);
        const p = toThree(x, y, z);
        positions.push(p.x, p.y, p.z);

        const tColor = Math.min(1, Math.max(0, (z + 1.5) / 3.5));
        const col = new THREE.Color().setHSL(0.62 - 0.54 * tColor, 0.78, 0.52);
        colors.push(col.r, col.g, col.b);
      }
    }

    const rowStride = segs + 1;
    for (let iy = 0; iy < segs; iy++) {
      for (let ix = 0; ix < segs; ix++) {
        const a = iy * rowStride + ix;
        const b = a + 1;
        const c = (iy + 1) * rowStride + ix;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const surfGeom = new THREE.BufferGeometry();
    surfGeom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    surfGeom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    surfGeom.setIndex(indices);
    surfGeom.computeVertexNormals();

    const surfMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.76,
      roughness: 0.35,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    group.add(new THREE.Mesh(surfGeom, surfMat));

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.12,
    });
    group.add(new THREE.Mesh(surfGeom, wireMat));

    // 2. Evaluation Point (x0, y0, z0) and Vertical Drop Line
    const z0 = cfg.evalZ(x0, y0);
    const [gx, gy] = cfg.evalGrad(x0, y0);
    const ptSurface = toThree(x0, y0, z0);
    const ptBase = toThree(x0, y0, 0);

    const sphereGeom = new THREE.SphereGeometry(0.085, 20, 20);
    const sphereMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const sphereMesh = new THREE.Mesh(sphereGeom, sphereMat);
    sphereMesh.position.copy(ptSurface);
    group.add(sphereMesh);

    const dropGeom = new THREE.BufferGeometry().setFromPoints([ptBase, ptSurface]);
    group.add(
      new THREE.Line(
        dropGeom,
        new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.7 })
      )
    );

    // 3. Tangent Plane Patch at (x0, y0, z0)
    if (showTangentPlane) {
      const halfSpan = 0.85;
      const corners: [number, number][] = [
        [-halfSpan, -halfSpan],
        [halfSpan, -halfSpan],
        [halfSpan, halfSpan],
        [-halfSpan, halfSpan],
      ];
      const planePts = corners.map(([dx, dy]) =>
        toThree(x0 + dx, y0 + dy, z0 + gx * dx + gy * dy)
      );

      const planeGeom = new THREE.BufferGeometry();
      planeGeom.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [
            planePts[0].x, planePts[0].y, planePts[0].z,
            planePts[1].x, planePts[1].y, planePts[1].z,
            planePts[2].x, planePts[2].y, planePts[2].z,
            planePts[0].x, planePts[0].y, planePts[0].z,
            planePts[2].x, planePts[2].y, planePts[2].z,
            planePts[3].x, planePts[3].y, planePts[3].z,
          ],
          3
        )
      );
      const planeMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      group.add(new THREE.Mesh(planeGeom, planeMat));

      const borderGeom = new THREE.BufferGeometry().setFromPoints([
        planePts[0],
        planePts[1],
        planePts[2],
        planePts[3],
        planePts[0],
      ]);
      group.add(new THREE.Line(borderGeom, new THREE.LineBasicMaterial({ color: 0x7dd3fc })));
    }

    // 4. Steepest-Ascent Gradient Vector ∇f = (fx, fy, 0) on xy-plane and at surface height
    const gradMag = Math.hypot(gx, gy);
    if (gradMag > 1e-4) {
      const arrowLen = Math.min(1.65, gradMag * 0.85);
      const gradDirThree = toThree(gx / gradMag, gy / gradMag, 0).normalize();
      group.add(
        new THREE.ArrowHelper(gradDirThree, ptBase, arrowLen, 0x22c55e, 0.2, 0.1)
      );
      group.add(
        new THREE.ArrowHelper(gradDirThree, ptSurface, arrowLen, 0xfacc15, 0.2, 0.1)
      );
    }

    // 5. Surface Normal Vector n = (-fx, -fy, 1)
    if (showNormal) {
      const nVec = toThree(-gx, -gy, 1).normalize();
      group.add(new THREE.ArrowHelper(nVec, ptSurface, 1.05, 0x38bdf8, 0.2, 0.1));
    }

    // 6. Horizontal Level Plane Slice z = z0
    if (showLevelSlice) {
      const sliceGeom = new THREE.PlaneGeometry(domain * 2, domain * 2);
      sliceGeom.rotateX(-Math.PI / 2);
      const sliceMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sliceMesh = new THREE.Mesh(sliceGeom, sliceMat);
      sliceMesh.position.y = z0;
      group.add(sliceMesh);
    }
  }, [surfaceId, x0, y0, showTangentPlane, showNormal, showLevelSlice]);

  const activeChallenge = MULTIVAR_CHALLENGES[challengeIdx];
  const isChallengeSolved =
    surfaceId === activeChallenge.surfaceId && activeChallenge.checkSolved(x0, y0, analysis);

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">University Multivariable Calculus • 3D WebGL Lab</span>
          <button
            type="button"
            className="hint-toggle-btn"
            onClick={() => {
              setX0(1.0);
              setY0(0.75);
            }}
          >
            <RotateCcw size={14} />
            Reset (x₀, y₀)
          </button>
        </div>

        <h2 className="problem-title">Scalar Fields, Tangent Planes &amp; Gradient Vectors ∇f</h2>
        <p className="problem-prompt">
          Move <MathDisplay latex="(x_0, y_0)" /> across the domain of{" "}
          <MathDisplay latex={SURFACES[surfaceId].formulaLatex} /> to inspect the linear tangent
          plane approximation, surface normal <MathDisplay latex="\mathbf{n}" /> (cyan), and
          steepest-ascent gradient <MathDisplay latex="\nabla f(x_0, y_0)" /> (gold/green).
        </p>

        {/* Surface Selector */}
        <div className="function-selector-row">
          {(Object.keys(SURFACES) as MultivarSurfaceId[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`tab-btn ${surfaceId === key ? "active" : ""}`}
              onClick={() => setSurfaceId(key)}
            >
              {SURFACES[key].label}
            </button>
          ))}
        </div>

        {/* Sliders & Overlays */}
        <div className="trig-controls-bar">
          <div className="angle-slider-box">
            <div className="slider-header">
              <label htmlFor="mv-x0">
                Coordinate <strong>x₀</strong>
              </label>
              <span className="slider-val">{x0.toFixed(2)}</span>
            </div>
            <input
              id="mv-x0"
              type="range"
              min={-2}
              max={2}
              step={0.25}
              value={x0}
              onChange={(e) => setX0(parseFloat(e.target.value))}
            />
          </div>

          <div className="angle-slider-box">
            <div className="slider-header">
              <label htmlFor="mv-y0">
                Coordinate <strong>y₀</strong>
              </label>
              <span className="slider-val">{y0.toFixed(2)}</span>
            </div>
            <input
              id="mv-y0"
              type="range"
              min={-2}
              max={2}
              step={0.25}
              value={y0}
              onChange={(e) => setY0(parseFloat(e.target.value))}
            />
          </div>

          <div className="wave-toggles">
            <label className="toggle-chip cos-chip">
              <input
                type="checkbox"
                checked={showTangentPlane}
                onChange={(e) => setShowTangentPlane(e.target.checked)}
              />
              Tangent Plane
            </label>
            <label className="toggle-chip">
              <input
                type="checkbox"
                checked={showNormal}
                onChange={(e) => setShowNormal(e.target.checked)}
              />
              Normal n
            </label>
            <label className="toggle-chip tan-chip">
              <input
                type="checkbox"
                checked={showLevelSlice}
                onChange={(e) => setShowLevelSlice(e.target.checked)}
              />
              Level Slice z = z₀
            </label>
          </div>
        </div>

        {/* 3D WebGL Viewport */}
        <div className="webgl-viewport-frame">
          <div ref={mountRef} className="webgl-canvas-mount" />
        </div>

        {/* Live SymPy Partial Derivatives, Gradient & Hessian Report */}
        {analysis && (
          <div className="sympy-matrix-report">
            <div className="trig-readout-grid">
              <div className="trig-stat-card sin-accent">
                <span className="readout-label">Partial Derivatives</span>
                <div className="trig-stat-val" style={{ fontSize: "0.95rem" }}>
                  <MathDisplay latex={`f_x = ${analysis.fx_latex}`} />
                </div>
                <div className="trig-stat-val" style={{ fontSize: "0.95rem" }}>
                  <MathDisplay latex={`f_y = ${analysis.fy_latex}`} />
                </div>
              </div>

              <div className="trig-stat-card tan-accent">
                <span className="readout-label">Gradient Vector ∇f(x₀, y₀)</span>
                <div className="trig-stat-val" style={{ fontSize: "0.98rem" }}>
                  <MathDisplay
                    latex={`\\langle ${analysis.grad_x_latex},\\; ${analysis.grad_y_latex} \\rangle`}
                  />
                </div>
                <span className="quadrant-tag">
                  Steepest Slope ‖∇f‖ = {analysis.grad_norm_float.toFixed(3)}
                </span>
              </div>

              <div className="trig-stat-card cos-accent">
                <span className="readout-label">Second-Derivative Test (Hessian)</span>
                <div className="trig-stat-val" style={{ fontSize: "0.95rem" }}>
                  D = {analysis.hessian_det_float.toFixed(3)}
                </div>
                <span className="quadrant-tag">{analysis.curvature_label}</span>
              </div>
            </div>

            <div className="eigen-box">
              <span className="readout-label">Exact Tangent Plane Linearization at (x₀, y₀)</span>
              <div style={{ marginTop: "0.3rem" }}>
                <MathDisplay latex={analysis.tangent_plane_latex} />
              </div>
            </div>
          </div>
        )}

        {/* Interactive Multivariable Calculus Challenge */}
        <div className="challenge-box">
          <div className="challenge-header">
            <div className="challenge-title-row">
              <Target size={18} />
              <strong>{activeChallenge.title}</strong>
            </div>
            <div className="challenge-switcher">
              {MULTIVAR_CHALLENGES.map((ch, idx) => (
                <button
                  key={ch.title}
                  type="button"
                  className={`mini-pill ${idx === challengeIdx ? "active" : ""}`}
                  onClick={() => {
                    setChallengeIdx(idx);
                    setSurfaceId(MULTIVAR_CHALLENGES[idx].surfaceId);
                    setShowHint(false);
                    setX0(1.25);
                    setY0(-1.0);
                  }}
                >
                  #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <p className="challenge-goal">
            Condition: <MathDisplay latex={activeChallenge.goalLatex} />
          </p>

          {isChallengeSolved ? (
            <div className="feedback-banner feedback-correct" style={{ marginTop: "0.75rem" }}>
              <CheckCircle2 size={20} />
              <div>
                <strong>Critical Point &amp; Hessian Classification Verified!</strong>
                <p>You positioned (x₀, y₀) where the tangent plane is horizontal (∇f = 0).</p>
              </div>
            </div>
          ) : (
            <div className="challenge-footer">
              <button
                type="button"
                className="hint-toggle-btn"
                onClick={() => setShowHint((prev) => !prev)}
              >
                {showHint ? "Hide Hint" : "Need a Hint?"}
              </button>
              {showHint && <span className="challenge-hint-text">{activeChallenge.hint}</span>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
