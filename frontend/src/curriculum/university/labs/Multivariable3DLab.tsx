import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RotateCcw, CheckCircle2, Target, Play, Pause } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import type { MultivarSurfaceId } from "@/types/math";
import { computeMultivarLocal } from "./universityMath";
import { clearGroup, createAxisLabelSprite, disposeObject3D } from "./threeHelpers";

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
  checkSolved: (x0: number, y0: number) => boolean;
  hint: string;
}

const MULTIVAR_CHALLENGES: MultivarChallenge[] = [
  {
    title: "Challenge 1: Locate the Global Minimum (Stationary Point)",
    surfaceId: "paraboloid",
    goalLatex: "\\nabla f(x_0, y_0) = \\mathbf{0} \\quad \\text{with} \\quad D > 0,\\; f_{xx} > 0",
    checkSolved: (x0, y0) => Math.abs(x0) < 0.08 && Math.abs(y0) < 0.08,
    hint: "Slide both x₀ and y₀ to 0.00 (or press Follow −∇f Descent) to reach the bottom of the bowl.",
  },
  {
    title: "Challenge 2: Balance on the Hyperbolic Saddle Point",
    surfaceId: "saddle",
    goalLatex: "\\nabla f(x_0, y_0) = \\mathbf{0} \\quad \\text{with} \\quad D = f_{xx}f_{yy} - f_{xy}^2 < 0",
    checkSolved: (x0, y0) => Math.abs(x0) < 0.08 && Math.abs(y0) < 0.08,
    hint: "Set x₀ = 0.00 and y₀ = 0.00 on the Hyperbolic Saddle to inspect a critical point where D < 0.",
  },
  {
    title: "Challenge 3: Climb to the Gaussian Summit",
    surfaceId: "gaussian",
    goalLatex: "f(x_0, y_0) = 2 \\quad \\text{and} \\quad \\|\\nabla f\\| = 0",
    checkSolved: (x0, y0) => Math.abs(x0) < 0.08 && Math.abs(y0) < 0.08,
    hint: "Move (x₀, y₀) to (0, 0) (or press Follow +∇f Ascent) to climb to the Gaussian peak z = 2.",
  },
];

export function Multivariable3DLab() {
  const [surfaceId, setSurfaceId] = useState<MultivarSurfaceId>("paraboloid");
  const [x0, setX0] = useState<number>(1.2);
  const [y0, setY0] = useState<number>(0.8);
  const [showTangentPlane, setShowTangentPlane] = useState<boolean>(true);
  const [showNormal, setShowNormal] = useState<boolean>(true);
  const [showLevelSlice, setShowLevelSlice] = useState<boolean>(true);
  const [flowMode, setFlowMode] = useState<"idle" | "descent" | "ascent">("idle");

  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const surfaceGroupRef = useRef<THREE.Group | null>(null);
  const probeGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  // Instant 0 ms exact partials, gradient, Hessian & tangent plane for all 4 surfaces
  const analysis = useMemo(() => computeMultivarLocal(surfaceId, x0, y0), [surfaceId, x0, y0]);

  // Smooth 60 fps Gradient Ascent / Descent Animation
  useEffect(() => {
    if (flowMode === "idle") return;
    const cfg = SURFACES[surfaceId];
    const sign = flowMode === "ascent" ? 1 : -1;
    let rafId = 0;
    let lastTs = performance.now();
    let cx = x0;
    let cy = y0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const [gx, gy] = cfg.evalGrad(cx, cy);
      const mag = Math.hypot(gx, gy);
      if (mag < 0.015) {
        if (Math.hypot(cx, cy) < 0.12) {
          setX0(0);
          setY0(0);
        }
        setFlowMode("idle");
        return;
      }
      const speed = 1.1;
      cx = Math.max(-2.0, Math.min(2.0, cx + sign * gx * dt * speed));
      cy = Math.max(-2.0, Math.min(2.0, cy + sign * gy * dt * speed));
      setX0(Number(cx.toFixed(2)));
      setY0(Number(cy.toFixed(2)));
      if (Math.abs(cx) >= 1.99 && Math.abs(cy) >= 1.99) {
        setFlowMode("idle");
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [flowMode, surfaceId]);

  // Initialize Three.js WebGL scene once with ResizeObserver & clean disposal
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const height = 430;
    const width = Math.max(280, container.clientWidth || 640);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0f172a");

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4.4, 3.6, 4.8);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = `${height}px`;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controlsRef.current = controls;

    const grid = new THREE.GridHelper(5, 10, 0x334155, 0x1e293b);
    scene.add(grid);

    const axesGroup = new THREE.Group();
    axesGroup.add(createAxisLabelSprite("+x", "#f87171", new THREE.Vector3(2.75, 0.06, 0)));
    axesGroup.add(createAxisLabelSprite("+y", "#4ade80", new THREE.Vector3(0, 0.06, -2.75)));
    axesGroup.add(createAxisLabelSprite("+z", "#60a5fa", new THREE.Vector3(0, 2.45, 0)));
    scene.add(axesGroup);

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(4, 8, 5);
    scene.add(dirLight);

    const surfaceGroup = new THREE.Group();
    const probeGroup = new THREE.Group();
    scene.add(surfaceGroup);
    scene.add(probeGroup);
    surfaceGroupRef.current = surfaceGroup;
    probeGroupRef.current = probeGroup;

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(280, container.clientWidth || 640);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height, false);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      ro.disconnect();
      window.removeEventListener("resize", handleResize);
      clearGroup(surfaceGroup);
      clearGroup(probeGroup);
      disposeObject3D(axesGroup);
      disposeObject3D(grid);
      controls.dispose();
      renderer.dispose();
      surfaceGroupRef.current = null;
      probeGroupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  // Rebuild heavy 48x48 surface mesh ONLY when surfaceId changes (with disposal)
  useEffect(() => {
    const group = surfaceGroupRef.current;
    if (!group) return;

    clearGroup(group);

    const cfg = SURFACES[surfaceId];
    const domain = 2.4;
    const segs = 48;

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
      opacity: 0.78,
      roughness: 0.35,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    group.add(new THREE.Mesh(surfGeom, surfMat));

    const wireGeom = surfGeom.clone();
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.12,
    });
    group.add(new THREE.Mesh(wireGeom, wireMat));
  }, [surfaceId]);

  // Rebuild lightweight probe, tangent plane, gradient arrow, normal & level slice at 60 fps
  useEffect(() => {
    const group = probeGroupRef.current;
    if (!group) return;

    clearGroup(group);

    const cfg = SURFACES[surfaceId];
    const domain = 2.4;
    const z0 = cfg.evalZ(x0, y0);
    const [gx, gy] = cfg.evalGrad(x0, y0);
    const ptSurface = toThree(x0, y0, z0);
    const ptBase = toThree(x0, y0, 0);

    // Evaluation sphere & drop line
    const sphereGeom = new THREE.SphereGeometry(0.09, 20, 20);
    const sphereMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const sphereMesh = new THREE.Mesh(sphereGeom, sphereMat);
    sphereMesh.position.copy(ptSurface);
    group.add(sphereMesh);

    const dropGeom = new THREE.BufferGeometry().setFromPoints([ptBase, ptSurface]);
    group.add(
      new THREE.Line(
        dropGeom,
        new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.75 })
      )
    );

    // Tangent Plane Patch at (x0, y0, z0)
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

    // Steepest-Ascent Gradient Vector ∇f = (fx, fy, 0) on xy-plane and at surface height
    const gradMag = Math.hypot(gx, gy);
    if (gradMag > 1e-4) {
      const arrowLen = Math.min(1.65, Math.max(0.35, gradMag * 0.85));
      const gradDirThree = toThree(gx / gradMag, gy / gradMag, 0).normalize();
      group.add(new THREE.ArrowHelper(gradDirThree, ptBase, arrowLen, 0x22c55e, 0.2, 0.1));
      group.add(new THREE.ArrowHelper(gradDirThree, ptSurface, arrowLen, 0xfacc15, 0.2, 0.1));
    }

    // Surface Normal Vector n = (-fx, -fy, 1)
    if (showNormal) {
      const nVec = toThree(-gx, -gy, 1).normalize();
      group.add(new THREE.ArrowHelper(nVec, ptSurface, 1.05, 0x38bdf8, 0.2, 0.1));
    }

    // Horizontal Level Plane Slice z = z0
    if (showLevelSlice) {
      const sliceGeom = new THREE.PlaneGeometry(domain * 2, domain * 2);
      sliceGeom.rotateX(-Math.PI / 2);
      const sliceMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sliceMesh = new THREE.Mesh(sliceGeom, sliceMat);
      sliceMesh.position.y = z0;
      group.add(sliceMesh);
    }
  }, [surfaceId, x0, y0, showTangentPlane, showNormal, showLevelSlice]);

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(4.4, 3.6, 4.8);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  const activeChallenge = MULTIVAR_CHALLENGES[challengeIdx];
  const isChallengeSolved =
    surfaceId === activeChallenge.surfaceId && activeChallenge.checkSolved(x0, y0);

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">University Multivariable Calculus • 3D WebGL Lab</span>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <button type="button" className="hint-toggle-btn" onClick={resetCamera}>
              Reset Camera
            </button>
            <button
              type="button"
              className="hint-toggle-btn"
              onClick={() => {
                setFlowMode("idle");
                setX0(1.2);
                setY0(0.8);
                resetCamera();
              }}
            >
              <RotateCcw size={14} />
              Reset (x₀, y₀)
            </button>
          </div>
        </div>

        <h2 className="problem-title">Scalar Fields, Tangent Planes &amp; Gradient Vectors ∇f</h2>
        <p className="problem-prompt">
          Move <MathDisplay latex="(x_0, y_0)" /> across the domain of{" "}
          <MathDisplay latex={SURFACES[surfaceId].formulaLatex} /> — or launch{" "}
          <strong>Gradient Ascent / Descent</strong> — to inspect the linear tangent plane,
          surface normal <MathDisplay latex="\mathbf{n}" /> (cyan), and steepest-ascent gradient{" "}
          <MathDisplay latex="\nabla f(x_0, y_0)" /> (gold/green).
        </p>

        {/* Surface Selector */}
        <div className="function-selector-row">
          {(Object.keys(SURFACES) as MultivarSurfaceId[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`tab-btn ${surfaceId === key ? "active" : ""}`}
              onClick={() => {
                setFlowMode("idle");
                setSurfaceId(key);
              }}
            >
              {SURFACES[key].label}
            </button>
          ))}
        </div>

        {/* Sliders, Gradient Flow Controls & Overlays */}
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
              step={0.1}
              value={x0}
              onChange={(e) => {
                setFlowMode("idle");
                setX0(parseFloat(e.target.value));
              }}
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
              step={0.1}
              value={y0}
              onChange={(e) => {
                setFlowMode("idle");
                setY0(parseFloat(e.target.value));
              }}
            />
          </div>

          <div className="wave-toggles">
            <button
              type="button"
              className="verify-btn"
              style={{ padding: "0.38rem 0.72rem", fontSize: "0.8rem" }}
              onClick={() => setFlowMode((m) => (m === "descent" ? "idle" : "descent"))}
            >
              {flowMode === "descent" ? <Pause size={13} /> : <Play size={13} />}
              {flowMode === "descent" ? "Stop" : "Follow −∇f Descent"}
            </button>
            <button
              type="button"
              className="secondary-step-btn"
              style={{ padding: "0.38rem 0.72rem", fontSize: "0.8rem" }}
              onClick={() => setFlowMode((m) => (m === "ascent" ? "idle" : "ascent"))}
            >
              {flowMode === "ascent" ? <Pause size={13} /> : <Play size={13} />}
              {flowMode === "ascent" ? "Stop" : "Follow +∇f Ascent"}
            </button>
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

        {/* Instant Partial Derivatives, Gradient & Hessian Report */}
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
                Steepest Slope ‖∇f‖ = {analysis.grad_norm_float.toFixed(3)} · z₀ = {analysis.z0_float.toFixed(3)}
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
            <span className="readout-label">Tangent Plane Linearization at (x₀, y₀)</span>
            <div style={{ marginTop: "0.3rem", overflowX: "auto" }}>
              <MathDisplay latex={analysis.tangent_plane_latex} />
            </div>
          </div>
        </div>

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
                    setFlowMode("idle");
                    setChallengeIdx(idx);
                    setSurfaceId(MULTIVAR_CHALLENGES[idx].surfaceId);
                    setShowHint(false);
                    setX0(1.2);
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
