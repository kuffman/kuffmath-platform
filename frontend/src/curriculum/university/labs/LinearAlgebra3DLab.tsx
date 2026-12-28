import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RotateCcw, CheckCircle2, Target, Box, Play, Pause } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { analyzeMatrix3x3 } from "@/services/casApi";
import type { MatrixAnalyzeResponse } from "@/types/math";
import { computeMatrixLocal, determinant3x3, type Matrix3 } from "./universityMath";
import { clearGroup, createAxisLabelSprite, disposeObject3D } from "./threeHelpers";

interface MatrixPreset {
  id: string;
  label: string;
  matrix: Matrix3;
}

const MATRIX_PRESETS: MatrixPreset[] = [
  {
    id: "anisotropic",
    label: "Anisotropic Stretch (Eigenbasis)",
    matrix: [
      [1.8, 0, 0],
      [0, 0.7, 0],
      [0, 0, 1.4],
    ],
  },
  {
    id: "shear",
    label: "3D Shear (det = 1)",
    matrix: [
      [1, 0.8, 0.4],
      [0, 1, 0],
      [0, 0, 1],
    ],
  },
  {
    id: "rotation_z",
    label: "Z-Rotation 45° (Orthogonal)",
    matrix: [
      [0.71, -0.71, 0],
      [0.71, 0.71, 0],
      [0, 0, 1],
    ],
  },
  {
    id: "reflection",
    label: "Mirror Reflection (det = -1)",
    matrix: [
      [-1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  },
  {
    id: "singular_proj",
    label: "Plane Collapse (Rank 2, det = 0)",
    matrix: [
      [1, 0, 0.5],
      [0, 1, 0.5],
      [0, 0, 0],
    ],
  },
];

interface LinAlgChallenge {
  title: string;
  goalLatex: string;
  checkSolved: (m: Matrix3, analysis: MatrixAnalyzeResponse) => boolean;
  hint: string;
}

const LINALG_CHALLENGES: LinAlgChallenge[] = [
  {
    title: "Challenge 1: Double the Unit Cube Volume",
    goalLatex: "\\det(A) = 2 \\quad \\text{(Volume scale factor = 2)}",
    checkSolved: (_, analysis) => Math.abs(analysis.determinant_float - 2) < 0.05,
    hint: "Set diagonal entries whose product equals 2, such as diag(2, 1, 1).",
  },
  {
    title: "Challenge 2: Orientation-Reversing Reflection",
    goalLatex: "\\det(A) = -1",
    checkSolved: (_, analysis) => Math.abs(analysis.determinant_float + 1) < 0.05,
    hint: "Select the Mirror Reflection preset or negate one axis on the identity matrix.",
  },
  {
    title: "Challenge 3: Dimensional Collapse (Singular Matrix)",
    goalLatex: "\\operatorname{rank}(A) = 2 \\quad \\text{and} \\quad \\det(A) = 0",
    checkSolved: (_, analysis) =>
      analysis.rank === 2 && Math.abs(analysis.determinant_float) < 1e-4,
    hint: "Make the third column a linear combination of the first two (or zero out the bottom row).",
  },
];

function lerpMatrix(a: Matrix3, t: number): Matrix3 {
  return [
    [1 - t + t * a[0][0], t * a[0][1], t * a[0][2]],
    [t * a[1][0], 1 - t + t * a[1][1], t * a[1][2]],
    [t * a[2][0], t * a[2][1], 1 - t + t * a[2][2]],
  ];
}

function applyMatVec(m: Matrix3, v: [number, number, number]): THREE.Vector3 {
  // Map mathematical (x, y, z) -> Three.js (x, z_up, -y) so Z points vertically upward
  const x = m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2];
  const y = m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2];
  const z = m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2];
  return new THREE.Vector3(x, z, -y);
}

function matricesEqual(a: Matrix3, b: Matrix3): boolean {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (Math.abs(a[r][c] - b[r][c]) > 1e-6) return false;
    }
  }
  return true;
}

export function LinearAlgebra3DLab() {
  const [matrix, setMatrix] = useState<Matrix3>(MATRIX_PRESETS[0].matrix);
  const [morphT, setMorphT] = useState<number>(1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showUnitCube, setShowUnitCube] = useState<boolean>(true);
  const [showEigenvectors, setShowEigenvectors] = useState<boolean>(true);
  const [sympyAnalysis, setSympyAnalysis] = useState<MatrixAnalyzeResponse | null>(null);
  const [analyzing, setAnalyzing] = useState<boolean>(false);

  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [showHint, setShowHint] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  // Instant 0 ms client-side analysis so visuals, eigenvectors & readouts NEVER block or blank
  const localAnalysis = useMemo(() => computeMatrixLocal(matrix), [matrix]);
  const analysis = sympyAnalysis ?? localAnalysis;
  const currentDet = useMemo(() => determinant3x3(lerpMatrix(matrix, morphT)), [matrix, morphT]);

  // Smooth 60 fps morph animation (0 -> 1 -> 0)
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    let dir = morphT >= 0.99 ? -1 : 1;
    let cur = morphT;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      cur += dir * dt * 0.55;
      if (cur >= 1) {
        cur = 1;
        dir = -1;
      } else if (cur <= 0) {
        cur = 0;
        dir = 1;
      }
      setMorphT(Number(cur.toFixed(3)));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Optional background SymPy exact symbolic enrichment (debounced; never clears local analysis on error)
  useEffect(() => {
    let cancelled = false;
    setSympyAnalysis(null);
    const timer = window.setTimeout(() => {
      setAnalyzing(true);
      analyzeMatrix3x3(matrix)
        .then((res) => {
          if (!cancelled) setSympyAnalysis(res);
        })
        .catch(() => {
          // Keep instant localAnalysis active seamlessly
        })
        .finally(() => {
          if (!cancelled) setAnalyzing(false);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [matrix]);

  // Initialize Three.js WebGL scene once with ResizeObserver & full cleanup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const height = 420;
    const width = Math.max(280, container.clientWidth || 640);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0f172a");

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(3.8, 3.1, 4.4);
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

    // Ground grid (X-Y horizontal plane in math coordinates)
    const grid = new THREE.GridHelper(6, 12, 0x334155, 0x1e293b);
    scene.add(grid);

    // Reference coordinate axes + labels
    const axesGroup = new THREE.Group();
    const axisLen = 2.6;
    const mkLine = (p1: THREE.Vector3, p2: THREE.Vector3, hex: number) => {
      const geom = new THREE.BufferGeometry().setFromPoints([p1, p2]);
      const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: 0.45 });
      return new THREE.Line(geom, mat);
    };
    axesGroup.add(mkLine(new THREE.Vector3(-axisLen, 0, 0), new THREE.Vector3(axisLen, 0, 0), 0xef4444));
    axesGroup.add(mkLine(new THREE.Vector3(0, 0, -axisLen), new THREE.Vector3(0, 0, axisLen), 0x22c55e));
    axesGroup.add(mkLine(new THREE.Vector3(0, -axisLen, 0), new THREE.Vector3(0, axisLen, 0), 0x3b82f6));
    axesGroup.add(createAxisLabelSprite("+x", "#f87171", new THREE.Vector3(axisLen + 0.28, 0.05, 0)));
    axesGroup.add(createAxisLabelSprite("+y", "#4ade80", new THREE.Vector3(0, 0.05, -axisLen - 0.28)));
    axesGroup.add(createAxisLabelSprite("+z", "#60a5fa", new THREE.Vector3(0, axisLen + 0.25, 0)));
    scene.add(axesGroup);

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(5, 8, 6);
    scene.add(dirLight);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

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
      clearGroup(dynamicGroup);
      disposeObject3D(axesGroup);
      disposeObject3D(grid);
      controls.dispose();
      renderer.dispose();
      dynamicGroupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  // Update 3D parallelepiped, basis vectors, and eigenvector rays when matrix/morphT changes
  useEffect(() => {
    const group = dynamicGroupRef.current;
    if (!group) return;

    clearGroup(group);

    const mCurr = lerpMatrix(matrix, morphT);
    const origin = new THREE.Vector3(0, 0, 0);

    // Ghost reference unit cube
    if (showUnitCube) {
      const unitGeom = new THREE.BoxGeometry(1, 1, 1);
      unitGeom.translate(0.5, 0.5, -0.5);
      const edges = new THREE.EdgesGeometry(unitGeom);
      unitGeom.dispose();
      const ghostLines = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.48 })
      );
      group.add(ghostLines);
    }

    // Transformed Parallelepiped Vertices
    const cornersMath: [number, number, number][] = [
      [0, 0, 0],
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ];
    const pts = cornersMath.map((c) => applyMatVec(mCurr, c));

    const edgePairs: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    const edgePositions: number[] = [];
    for (const [i, j] of edgePairs) {
      edgePositions.push(pts[i].x, pts[i].y, pts[i].z, pts[j].x, pts[j].y, pts[j].z);
    }
    const wireGeom = new THREE.BufferGeometry();
    wireGeom.setAttribute("position", new THREE.Float32BufferAttribute(edgePositions, 3));
    const isFlipped = currentDet < -1e-6;
    const wireMat = new THREE.LineBasicMaterial({ color: isFlipped ? 0xfb7185 : 0x38bdf8 });
    group.add(new THREE.LineSegments(wireGeom, wireMat));

    // Translucent Parallelepiped Faces (12 triangles)
    const triIndices = [
      0, 1, 2, 0, 2, 3,
      4, 6, 5, 4, 7, 6,
      0, 4, 5, 0, 5, 1,
      2, 6, 7, 2, 7, 3,
      1, 5, 6, 1, 6, 2,
      0, 3, 7, 0, 7, 4,
    ];
    const facePositions: number[] = [];
    for (const idx of triIndices) {
      facePositions.push(pts[idx].x, pts[idx].y, pts[idx].z);
    }
    const faceGeom = new THREE.BufferGeometry();
    faceGeom.setAttribute("position", new THREE.Float32BufferAttribute(facePositions, 3));
    faceGeom.computeVertexNormals();
    const faceMat = new THREE.MeshBasicMaterial({
      color: isFlipped ? 0xf43f5e : 0x0ea5e9,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(faceGeom, faceMat));

    // Basis Arrows: e1' (Red), e2' (Green), e3' (Blue)
    const addArrow = (target: THREE.Vector3, hex: number) => {
      const len = target.length();
      if (len < 1e-4) return;
      const dir = target.clone().normalize();
      const arrow = new THREE.ArrowHelper(
        dir,
        origin,
        len,
        hex,
        Math.min(0.24, len * 0.28),
        Math.min(0.12, len * 0.16)
      );
      group.add(arrow);
    };

    addArrow(applyMatVec(mCurr, [1, 0, 0]), 0xf87171);
    addArrow(applyMatVec(mCurr, [0, 1, 0]), 0x4ade80);
    addArrow(applyMatVec(mCurr, [0, 0, 1]), 0x60a5fa);

    // Eigenvector Span Lines & Transformed Eigenvectors (Gold)
    if (showEigenvectors) {
      const idMat: Matrix3 = [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ];
      for (const eig of analysis.eigenvalues) {
        if (!eig.is_real || !eig.eigenvector_float) continue;
        const [vx, vy, vz] = eig.eigenvector_float;
        const pNeg = applyMatVec(idMat, [-2.6 * vx, -2.6 * vy, -2.6 * vz]);
        const pPos = applyMatVec(idMat, [2.6 * vx, 2.6 * vy, 2.6 * vz]);
        const spanGeom = new THREE.BufferGeometry().setFromPoints([pNeg, pPos]);
        const spanMat = new THREE.LineBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.68,
        });
        group.add(new THREE.Line(spanGeom, spanMat));

        const stretched = applyMatVec(mCurr, [vx, vy, vz]);
        addArrow(stretched, 0xfacc15);
      }
    }
  }, [matrix, morphT, showUnitCube, showEigenvectors, analysis, currentDet]);

  const updateCell = (r: number, c: number, rawVal: string) => {
    const num = parseFloat(rawVal);
    const safeVal = Number.isFinite(num) ? num : 0;
    setMatrix((prev) => {
      const copy: Matrix3 = [
        [...prev[0]],
        [...prev[1]],
        [...prev[2]],
      ];
      copy[r][c] = safeVal;
      return copy;
    });
  };

  const resetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(3.8, 3.1, 4.4);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  };

  const activeChallenge = LINALG_CHALLENGES[challengeIdx];
  const isChallengeSolved = activeChallenge.checkSolved(matrix, analysis);

  return (
    <section className="lab-container">
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">University Linear Algebra • 3D WebGL Lab</span>
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <button type="button" className="hint-toggle-btn" onClick={resetCamera}>
              Reset Camera
            </button>
            <button
              type="button"
              className="hint-toggle-btn"
              onClick={() => {
                setIsPlaying(false);
                setMatrix(MATRIX_PRESETS[0].matrix);
                setMorphT(1.0);
                resetCamera();
              }}
            >
              <RotateCcw size={14} />
              Reset Transform
            </button>
          </div>
        </div>

        <h2 className="problem-title">3D Linear Transformations, Determinants &amp; Eigenspaces</h2>
        <p className="problem-prompt">
          Drag to orbit in 3D, scroll to zoom, and adjust the <strong>3×3 matrix A</strong> or play
          the morph <MathDisplay latex="t \in [0, 1]" /> to watch how <MathDisplay latex="A" /> deforms
          the unit cube into a parallelepiped of volume <MathDisplay latex="|\det(A)|" /> while
          keeping real eigenvectors (gold) on their invariant span lines.
        </p>

        {/* Preset Selector */}
        <div className="function-selector-row">
          {MATRIX_PRESETS.map((preset) => {
            const isSelected = matricesEqual(matrix, preset.matrix);
            return (
              <button
                key={preset.id}
                type="button"
                className={`tab-btn ${isSelected ? "active" : ""}`}
                onClick={() => {
                  setIsPlaying(false);
                  setMatrix(preset.matrix);
                  setMorphT(1.0);
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Matrix Editor + Morph Controls */}
        <div className="linalg-top-grid">
          <div className="matrix-editor-box">
            <div className="matrix-editor-label">Transformation Matrix A (ℝ³ → ℝ³)</div>
            <div className="matrix-grid-3x3">
              {matrix.map((row, rIdx) =>
                row.map((val, cIdx) => (
                  <input
                    key={`${rIdx}-${cIdx}`}
                    type="number"
                    step={0.25}
                    value={val}
                    aria-label={`Row ${rIdx + 1} Column ${cIdx + 1}`}
                    className={`matrix-cell-input col-accent-${cIdx}`}
                    onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                  />
                ))
              )}
            </div>
            <div className="basis-legend">
              <span className="legend-e1">■ Col 1: Aî</span>
              <span className="legend-e2">■ Col 2: Aĵ</span>
              <span className="legend-e3">■ Col 3: Ak̂</span>
              <span className="legend-eig">■ Eigenvectors</span>
            </div>
          </div>

          <div className="linalg-controls-panel">
            <div className="angle-slider-box">
              <div className="slider-header">
                <label htmlFor="morph-t-slider">
                  Interpolation <strong>(1 − t)I + tA</strong> · Current Volume{" "}
                  <strong>|{currentDet.toFixed(2)}|</strong>
                </label>
                <span className="slider-val">t = {morphT.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                <button
                  type="button"
                  className="verify-btn"
                  style={{ padding: "0.4rem 0.75rem", fontSize: "0.82rem" }}
                  onClick={() => setIsPlaying((p) => !p)}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? "Pause" : "Animate"}
                </button>
                <input
                  id="morph-t-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={morphT}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setMorphT(parseFloat(e.target.value));
                  }}
                />
              </div>
            </div>

            <div className="wave-toggles" style={{ marginTop: "0.75rem" }}>
              <label className="toggle-chip">
                <input
                  type="checkbox"
                  checked={showUnitCube}
                  onChange={(e) => setShowUnitCube(e.target.checked)}
                />
                <Box size={14} /> Reference Unit Cube
              </label>
              <label className="toggle-chip tan-chip">
                <input
                  type="checkbox"
                  checked={showEigenvectors}
                  onChange={(e) => setShowEigenvectors(e.target.checked)}
                />
                Eigenvector Rays
              </label>
            </div>
          </div>
        </div>

        {/* 3D WebGL Viewport */}
        <div className="webgl-viewport-frame">
          <div ref={mountRef} className="webgl-canvas-mount" />
        </div>

        {/* Live Matrix Invariants (Instant local + exact symbolic refinement) */}
        <div className="sympy-matrix-report">
          <div className="trig-readout-grid">
            <div className="trig-stat-card sin-accent">
              <span className="readout-label">Determinant det(A)</span>
              <div className="trig-stat-val">
                <MathDisplay latex={analysis.determinant_latex} />
              </div>
              <span className="quadrant-tag">
                {analysis.determinant_float < -1e-6
                  ? "Orientation Reversed (Red)"
                  : Math.abs(analysis.determinant_float) <= 1e-6
                    ? "Singular (Collapsed)"
                    : "Orientation Preserved"}
              </span>
            </div>

            <div className="trig-stat-card cos-accent">
              <span className="readout-label">Rank &amp; Trace</span>
              <div className="trig-stat-val">
                rank = {analysis.rank}, tr = <MathDisplay latex={analysis.trace_latex} />
              </div>
              <span className="quadrant-tag">
                {analysis.is_invertible ? "Invertible (Full Rank)" : "Non-Invertible"}
              </span>
            </div>

            <div className="trig-stat-card tan-accent">
              <span className="readout-label">Characteristic Polynomial p(λ)</span>
              <div className="trig-stat-val" style={{ fontSize: "0.92rem" }}>
                <MathDisplay latex={analysis.charpoly_latex} />
              </div>
            </div>
          </div>

          <div className="eigen-rref-grid">
            <div className="eigen-box">
              <span className="readout-label">
                Eigenvalues {analyzing ? "(refining exact form…)" : ""}
              </span>
              <div className="eigen-pills">
                {analysis.eigenvalues.map((ev, i) => (
                  <span key={i} className="eigen-pill">
                    <MathDisplay latex={`\\lambda_${i + 1} = ${ev.value_latex}`} /> (mult{" "}
                    {ev.multiplicity})
                  </span>
                ))}
              </div>
            </div>

            <div className="eigen-box">
              <span className="readout-label">Reduced Row Echelon Form RREF(A)</span>
              <div style={{ marginTop: "0.35rem", overflowX: "auto" }}>
                <MathDisplay latex={analysis.rref_latex} />
              </div>
            </div>
          </div>
        </div>

        {/* Interactive 3D Linear Algebra Challenge */}
        <div className="challenge-box">
          <div className="challenge-header">
            <div className="challenge-title-row">
              <Target size={18} />
              <strong>{activeChallenge.title}</strong>
            </div>
            <div className="challenge-switcher">
              {LINALG_CHALLENGES.map((ch, idx) => (
                <button
                  key={ch.title}
                  type="button"
                  className={`mini-pill ${idx === challengeIdx ? "active" : ""}`}
                  onClick={() => {
                    setChallengeIdx(idx);
                    setShowHint(false);
                  }}
                >
                  #{idx + 1}
                </button>
              ))}
            </div>
          </div>

          <p className="challenge-goal">
            Target Invariant: <MathDisplay latex={activeChallenge.goalLatex} />
          </p>

          {isChallengeSolved ? (
            <div className="feedback-banner feedback-correct" style={{ marginTop: "0.75rem" }}>
              <CheckCircle2 size={20} />
              <div>
                <strong>Matrix Invariant Verified!</strong>
                <p>Your 3D transformation satisfies the exact geometric and algebraic condition.</p>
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
