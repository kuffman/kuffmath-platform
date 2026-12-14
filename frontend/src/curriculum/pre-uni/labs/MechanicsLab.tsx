import { useEffect, useState } from "react";
import { Compass, Gauge, Play, RotateCcw, Sliders } from "lucide-react";
import { MathDisplay } from "@/engine/math/MathDisplay";
import { analyzeMechanics } from "@/services/casApi";
import type {
  MechanicsAnalyzeResponse,
  MechanicsScenarioId,
  PulleyModeId,
} from "@/types/math";

function ArrowMarkerDefs() {
  return (
    <defs>
      <marker id="vec-blue" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#2563eb" />
      </marker>
      <marker id="vec-emerald" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#059669" />
      </marker>
      <marker id="vec-rose" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#e11d48" />
      </marker>
      <marker id="vec-amber" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L7,3 z" fill="#d97706" />
      </marker>
    </defs>
  );
}

export function MechanicsLab() {
  const [scenario, setScenario] = useState<MechanicsScenarioId>("inclined_plane");

  // Inclined Plane controls
  const [massKg, setMassKg] = useState<number>(5);
  const [inclineDeg, setInclineDeg] = useState<number>(30);
  const [mu, setMu] = useState<number>(0.25);
  const [pullForce, setPullForce] = useState<number>(35);
  const [pullAngleDeg, setPullAngleDeg] = useState<number>(15);

  // Pulley controls
  const [pulleyMode, setPulleyMode] = useState<PulleyModeId>("table_hanging");
  const [mass1Kg, setMass1Kg] = useState<number>(4);
  const [mass2Kg, setMass2Kg] = useState<number>(6);

  // Projectile controls
  const [launchSpeed, setLaunchSpeed] = useState<number>(25);
  const [launchAngleDeg, setLaunchAngleDeg] = useState<number>(40);
  const [initialHeight, setInitialHeight] = useState<number>(0);

  // Shared time scrubber
  const [evalTimeS, setEvalTimeS] = useState<number>(1.5);
  const [showComponents, setShowComponents] = useState<boolean>(true);

  const [data, setData] = useState<MechanicsAnalyzeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);

    analyzeMechanics({
      scenario_id: scenario,
      mass_kg: massKg,
      incline_deg: inclineDeg,
      mu,
      pull_force_n: pullForce,
      pull_angle_deg: pullAngleDeg,
      pulley_mode: pulleyMode,
      mass1_kg: mass1Kg,
      mass2_kg: mass2Kg,
      launch_speed: launchSpeed,
      launch_angle_deg: launchAngleDeg,
      initial_height: initialHeight,
      eval_time_s: evalTimeS,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : "Mechanics solver unavailable.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    scenario,
    massKg,
    inclineDeg,
    mu,
    pullForce,
    pullAngleDeg,
    pulleyMode,
    mass1Kg,
    mass2Kg,
    launchSpeed,
    launchAngleDeg,
    initialHeight,
    evalTimeS,
  ]);

  const handleReset = () => {
    if (scenario === "inclined_plane") {
      setMassKg(5);
      setInclineDeg(30);
      setMu(0.25);
      setPullForce(35);
      setPullAngleDeg(15);
      setEvalTimeS(1.5);
    } else if (scenario === "pulley_system") {
      setPulleyMode("table_hanging");
      setMass1Kg(4);
      setMass2Kg(6);
      setInclineDeg(0);
      setMu(0.2);
      setEvalTimeS(1.0);
    } else {
      setLaunchSpeed(25);
      setLaunchAngleDeg(40);
      setInitialHeight(0);
      setEvalTimeS(1.5);
    }
  };

  const ip = data?.inclined_plane ?? null;
  const ps = data?.pulley_system ?? null;
  const pj = data?.projectile_2d ?? null;

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-sky-200">
              <Compass size={13} />
              <span>Cambridge A-Level (9709 Paper 4 · M1)</span>
            </div>
            <h2 className="text-lg font-bold text-slate-950">
              2D Mechanics &amp; Kinematics Simulator (g = 9.8 m s⁻²)
            </h2>
            <p className="text-xs text-slate-500">
              Resolve free-body force diagrams, limiting friction, pulley tension, and 2D projectile trajectories symbolically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "inclined_plane", label: "1. Inclined Plane & Friction" },
                { id: "pulley_system", label: "2. Connected Pulleys" },
                { id: "projectile_2d", label: "3. 2D Projectile Motion" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScenario(tab.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  scenario === tab.id
                    ? "border-slate-900 bg-slate-900 text-white shadow-2xs"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-700 uppercase">
              <Sliders size={14} />
              Physical Parameters
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={12} />
              Reset
            </button>
          </div>

          {scenario === "inclined_plane" && (
            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Block Mass (m)</span>
                  <span className="font-mono font-semibold">{massKg.toFixed(1)} kg</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={25}
                  step={0.5}
                  value={massKg}
                  onChange={(e) => setMassKg(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Plane Inclination (θ)</span>
                  <span className="font-mono font-semibold">{inclineDeg.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  step={1}
                  value={inclineDeg}
                  onChange={(e) => setInclineDeg(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Coefficient of Friction (μ)</span>
                  <span className="font-mono font-semibold">{mu.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={mu}
                  onChange={(e) => setMu(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Applied Pull Force (P)</span>
                  <span className="font-mono font-semibold">{pullForce.toFixed(0)} N</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={150}
                  step={1}
                  value={pullForce}
                  onChange={(e) => setPullForce(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Pull Angle to Slope (α)</span>
                  <span className="font-mono font-semibold">{pullAngleDeg.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={1}
                  value={pullAngleDeg}
                  onChange={(e) => setPullAngleDeg(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={showComponents}
                  onChange={(e) => setShowComponents(e.target.checked)}
                />
                Show resolved weight &amp; force components
              </label>
            </div>
          )}

          {scenario === "pulley_system" && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPulleyMode("table_hanging")}
                  className={`rounded-lg py-1.5 font-semibold transition ${
                    pulleyMode === "table_hanging"
                      ? "bg-white text-slate-950 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Slope / Table + Hanging
                </button>
                <button
                  type="button"
                  onClick={() => setPulleyMode("atwood_vertical")}
                  className={`rounded-lg py-1.5 font-semibold transition ${
                    pulleyMode === "atwood_vertical"
                      ? "bg-white text-slate-950 shadow-2xs"
                      : "text-slate-600"
                  }`}
                >
                  Vertical Atwood
                </button>
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Mass m₁ ({pulleyMode === "table_hanging" ? "on plane" : "left"})</span>
                  <span className="font-mono font-semibold">{mass1Kg.toFixed(1)} kg</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={0.5}
                  value={mass1Kg}
                  onChange={(e) => setMass1Kg(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Mass m₂ ({pulleyMode === "table_hanging" ? "hanging" : "right"})</span>
                  <span className="font-mono font-semibold">{mass2Kg.toFixed(1)} kg</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={0.5}
                  value={mass2Kg}
                  onChange={(e) => setMass2Kg(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              {pulleyMode === "table_hanging" && (
                <>
                  <div>
                    <div className="mb-1 flex justify-between font-medium">
                      <span>Plane Inclination (θ)</span>
                      <span className="font-mono font-semibold">{inclineDeg.toFixed(0)}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      step={1}
                      value={inclineDeg}
                      onChange={(e) => setInclineDeg(Number(e.target.value))}
                      className="w-full accent-slate-900"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between font-medium">
                      <span>Surface Friction (μ)</span>
                      <span className="font-mono font-semibold">{mu.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={mu}
                      onChange={(e) => setMu(Number(e.target.value))}
                      className="w-full accent-slate-900"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {scenario === "projectile_2d" && (
            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Launch Speed (u)</span>
                  <span className="font-mono font-semibold">{launchSpeed.toFixed(1)} m s⁻¹</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={1}
                  value={launchSpeed}
                  onChange={(e) => setLaunchSpeed(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Launch Angle (θ)</span>
                  <span className="font-mono font-semibold">{launchAngleDeg.toFixed(0)}°</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={85}
                  step={1}
                  value={launchAngleDeg}
                  onChange={(e) => setLaunchAngleDeg(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between font-medium">
                  <span>Initial Launch Height (h₀)</span>
                  <span className="font-mono font-semibold">{initialHeight.toFixed(1)} m</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={initialHeight}
                  onChange={(e) => setInitialHeight(Number(e.target.value))}
                  className="w-full accent-slate-900"
                />
              </div>
            </div>
          )}

          <div className="border-t border-slate-100 pt-2.5 text-xs">
            <div className="mb-1 flex justify-between font-medium">
              <span className="inline-flex items-center gap-1">
                <Play size={12} />
                Kinematics Time Scrubber (t)
              </span>
              <span className="font-mono font-semibold">{evalTimeS.toFixed(2)} s</span>
            </div>
            <input
              type="range"
              min={0}
              max={scenario === "projectile_2d" && pj ? Math.max(0.5, Number(pj.time_of_flight_s.toFixed(2))) : 6}
              step={0.05}
              value={evalTimeS}
              onChange={(e) => setEvalTimeS(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>
        </div>

        {/* Center 2D Free-Body Diagram & Trajectory Canvas */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-slate-700 uppercase">
              2D Vector &amp; Kinematics Canvas
            </span>
            {loading && <span className="text-[11px] text-slate-400">Solving…</span>}
          </div>

          {errorMsg ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              {errorMsg}
            </div>
          ) : scenario === "inclined_plane" && ip ? (
            <InclinedPlaneSvg result={ip} showComponents={showComponents} />
          ) : scenario === "pulley_system" && ps ? (
            <PulleySystemSvg result={ps} />
          ) : scenario === "projectile_2d" && pj ? (
            <ProjectileSvg result={pj} />
          ) : (
            <div className="flex h-64 items-center justify-center text-xs text-slate-400">
              Initializing mechanics diagram…
            </div>
          )}

          <div className="mt-2 flex flex-wrap gap-3 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-600" /> Weight (mg)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-600" /> Normal / Tension
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-blue-600" /> Applied / Velocity
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-600" /> Friction (Fᵣ)
            </span>
          </div>
        </div>

        {/* Right Column: SymPy Equations & Numerical Readouts */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
            <Gauge size={14} />
            <span>Equations of Motion &amp; Verdict</span>
          </div>

          {ip && scenario === "inclined_plane" && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 font-medium text-slate-800">
                {ip.motion_verdict}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Normal R</div>
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {ip.normal_reaction_n.toFixed(2)} N
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Friction Fᵣ</div>
                  <div className="font-mono text-sm font-bold text-amber-700">
                    {ip.friction_force_n.toFixed(2)} N
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Accel a</div>
                  <div className="font-mono text-sm font-bold text-blue-700">
                    {ip.acceleration_ms2.toFixed(3)} m/s²
                  </div>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Perpendicular (⊥ plane):
                  </span>
                  <MathDisplay latex={ip.perp_equation_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Friction Law:
                  </span>
                  <MathDisplay latex={ip.friction_equation_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Parallel (∥ plane, F = ma):
                  </span>
                  <MathDisplay latex={ip.parallel_equation_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    SUVAT at t = {ip.eval_time_s} s:
                  </span>
                  <MathDisplay latex={ip.kinematics_latex} />
                </div>
              </div>
            </div>
          )}

          {ps && scenario === "pulley_system" && (
            <div className="space-y-2.5 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 font-medium text-slate-800">
                {ps.motion_verdict}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Accel a</div>
                  <div className="font-mono text-sm font-bold text-blue-700">
                    {ps.acceleration_ms2.toFixed(3)} m/s²
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Tension T</div>
                  <div className="font-mono text-sm font-bold text-emerald-700">
                    {ps.tension_n.toFixed(2)} N
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Pulley Force</div>
                  <div className="font-mono text-sm font-bold text-purple-700">
                    {ps.pulley_force_n.toFixed(2)} N
                  </div>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Particle 1 (m₁):
                  </span>
                  <MathDisplay latex={ps.eq_m1_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Particle 2 (m₂):
                  </span>
                  <MathDisplay latex={ps.eq_m2_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Coupled System Solution:
                  </span>
                  <MathDisplay latex={ps.system_solution_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Resultant Force on Smooth Pulley:
                  </span>
                  <MathDisplay latex={ps.pulley_force_latex} />
                </div>
              </div>
            </div>
          )}

          {pj && scenario === "projectile_2d" && (
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Flight Time T</div>
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {pj.time_of_flight_s.toFixed(2)} s
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Range R</div>
                  <div className="font-mono text-sm font-bold text-blue-700">
                    {pj.range_m.toFixed(2)} m
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2">
                  <div className="text-[10px] text-slate-500">Max Height</div>
                  <div className="font-mono text-sm font-bold text-emerald-700">
                    {pj.max_height_m.toFixed(2)} m
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-2.5 text-slate-800">
                <div className="font-semibold text-sky-950">
                  State at t = {pj.clamped_time_s.toFixed(2)} s:
                </div>
                <div className="mt-1 font-mono text-[11px]">
                  Pos: ({pj.x_at_t_m.toFixed(2)} m, {pj.y_at_t_m.toFixed(2)} m) • Speed:{" "}
                  {pj.speed_at_t_ms.toFixed(2)} m/s ({pj.velocity_angle_deg.toFixed(1)}°)
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Parametric Equations:
                  </span>
                  <MathDisplay latex={pj.parametric_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Cartesian Trajectory y(x):
                  </span>
                  <MathDisplay latex={pj.trajectory_latex} />
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">
                    Flight Summary:
                  </span>
                  <MathDisplay latex={pj.key_metrics_latex} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function InclinedPlaneSvg({
  result,
  showComponents,
}: {
  result: NonNullable<MechanicsAnalyzeResponse["inclined_plane"]>;
  showComponents: boolean;
}) {
  const theta = (result.incline_deg * Math.PI) / 180;
  const alpha = (result.pull_angle_deg * Math.PI) / 180;

  const x0 = 45;
  const y0 = 225;
  const rampLen = 250;
  const x1 = x0 + rampLen * Math.cos(theta);
  const y1 = y0 - rampLen * Math.sin(theta);

  const midX = x0 + 0.5 * rampLen * Math.cos(theta);
  const midY = y0 - 0.5 * rampLen * Math.sin(theta);
  const nx = -Math.sin(theta);
  const ny = -Math.cos(theta);
  const tx = Math.cos(theta);
  const ty = -Math.sin(theta);

  const bx = midX + 18 * nx;
  const by = midY + 18 * ny;

  const rLen = Math.min(70, Math.max(15, result.normal_reaction_n * 1.1));
  const wLen = Math.min(72, Math.max(24, result.weight_n * 0.9));
  const pLen = Math.min(75, Math.max(0, result.pull_force_n * 0.95));
  const fLen = Math.min(65, Math.abs(result.friction_force_n) * 1.4);

  const pullDirAngle = theta + alpha;
  const pxEnd = bx + pLen * Math.cos(pullDirAngle);
  const pyEnd = by - pLen * Math.sin(pullDirAngle);

  const fSign = result.friction_force_n >= 0 ? 1 : -1;

  return (
    <svg viewBox="0 0 340 260" className="h-64 w-full rounded-xl bg-slate-50/70">
      <ArrowMarkerDefs />
      <line x1={x0} y1={y0} x2={310} y2={y0} stroke="#94a3b8" strokeWidth="2" />
      <polygon
        points={`${x0},${y0} ${x1},${y1} ${x1},${y0}`}
        fill="#e2e8f0"
        stroke="#475569"
        strokeWidth="2"
      />
      <text x={x0 + 36} y={y0 - 6} fontSize="11" fill="#334155" fontWeight="600">
        θ = {result.incline_deg.toFixed(0)}°
      </text>

      <g transform={`translate(${bx}, ${by}) rotate(${-result.incline_deg})`}>
        <rect
          x={-22}
          y={-16}
          width={44}
          height={32}
          rx={4}
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="2"
        />
        <text x={0} y={4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
          {result.mass_kg}kg
        </text>
      </g>

      <line
        x1={bx}
        y1={by}
        x2={bx}
        y2={by + wLen}
        stroke="#e11d48"
        strokeWidth="2.4"
        markerEnd="url(#vec-rose)"
      />
      <text x={bx + 6} y={by + wLen - 2} fontSize="11" fontWeight="700" fill="#be123c">
        mg
      </text>

      {showComponents && result.incline_deg > 0 && (
        <>
          <line
            x1={bx}
            y1={by}
            x2={bx - wLen * Math.cos(theta) * nx}
            y2={by - wLen * Math.cos(theta) * ny}
            stroke="#fb7185"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
          <line
            x1={bx}
            y1={by}
            x2={bx - wLen * Math.sin(theta) * tx}
            y2={by - wLen * Math.sin(theta) * ty}
            stroke="#fb7185"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
        </>
      )}

      {result.normal_reaction_n > 0.1 && (
        <>
          <line
            x1={bx}
            y1={by}
            x2={bx + rLen * nx}
            y2={by + rLen * ny}
            stroke="#059669"
            strokeWidth="2.4"
            markerEnd="url(#vec-emerald)"
          />
          <text
            x={bx + (rLen + 10) * nx - 6}
            y={by + (rLen + 10) * ny}
            fontSize="11"
            fontWeight="700"
            fill="#047857"
          >
            R
          </text>
        </>
      )}

      {result.pull_force_n > 0.5 && (
        <>
          <line
            x1={bx}
            y1={by}
            x2={pxEnd}
            y2={pyEnd}
            stroke="#2563eb"
            strokeWidth="2.4"
            markerEnd="url(#vec-blue)"
          />
          <text x={pxEnd + 5} y={pyEnd - 4} fontSize="11" fontWeight="700" fill="#1d4ed8">
            P ({result.pull_angle_deg.toFixed(0)}°)
          </text>
        </>
      )}

      {fLen > 3 && (
        <>
          <line
            x1={midX}
            y1={midY}
            x2={midX + fSign * fLen * tx}
            y2={midY + fSign * fLen * ty}
            stroke="#d97706"
            strokeWidth="2.4"
            markerEnd="url(#vec-amber)"
          />
          <text
            x={midX + fSign * (fLen + 10) * tx}
            y={midY + fSign * (fLen + 10) * ty + 12}
            fontSize="11"
            fontWeight="700"
            fill="#b45309"
          >
            Fᵣ
          </text>
        </>
      )}
    </svg>
  );
}

function PulleySystemSvg({
  result,
}: {
  result: NonNullable<MechanicsAnalyzeResponse["pulley_system"]>;
}) {
  if (result.pulley_mode === "atwood_vertical") {
    return (
      <svg viewBox="0 0 340 260" className="h-64 w-full rounded-xl bg-slate-50/70">
        <ArrowMarkerDefs />
        <line x1={110} y1={24} x2={230} y2={24} stroke="#334155" strokeWidth="4" />
        <line x1={170} y1={24} x2={170} y2={58} stroke="#475569" strokeWidth="3" />
        <circle cx={170} cy={58} r={22} fill="#e2e8f0" stroke="#0f172a" strokeWidth="2.5" />
        <line x1={148} y1={58} x2={148} y2={155} stroke="#0f172a" strokeWidth="2" />
        <line x1={192} y1={58} x2={192} y2={165} stroke="#0f172a" strokeWidth="2" />

        <rect x={126} y={155} width={44} height={34} rx={4} fill="#fff" stroke="#0f172a" strokeWidth="2" />
        <text x={148} y={176} textAnchor="middle" fontSize="10" fontWeight="700">
          m₁ {result.mass1_kg}kg
        </text>
        <line x1={148} y1={155} x2={148} y2={115} stroke="#059669" strokeWidth="2.2" markerEnd="url(#vec-emerald)" />
        <text x={132} y={125} fontSize="11" fontWeight="700" fill="#047857">T</text>
        <line x1={148} y1={189} x2={148} y2={228} stroke="#e11d48" strokeWidth="2.2" markerEnd="url(#vec-rose)" />
        <text x={122} y={225} fontSize="10" fontWeight="700" fill="#be123c">m₁g</text>

        <rect x={170} y={165} width={44} height={34} rx={4} fill="#fff" stroke="#0f172a" strokeWidth="2" />
        <text x={192} y={186} textAnchor="middle" fontSize="10" fontWeight="700">
          m₂ {result.mass2_kg}kg
        </text>
        <line x1={192} y1={165} x2={192} y2={125} stroke="#059669" strokeWidth="2.2" markerEnd="url(#vec-emerald)" />
        <text x={200} y={135} fontSize="11" fontWeight="700" fill="#047857">T</text>
        <line x1={192} y1={199} x2={192} y2={238} stroke="#e11d48" strokeWidth="2.2" markerEnd="url(#vec-rose)" />
        <text x={200} y={235} fontSize="10" fontWeight="700" fill="#be123c">m₂g</text>
      </svg>
    );
  }

  const theta = (result.incline_deg * Math.PI) / 180;
  const px = 235;
  const py = 75;
  const len = 185;
  const sx = px - len * Math.cos(theta);
  const sy = py + len * Math.sin(theta);

  const bx = px - 0.55 * len * Math.cos(theta) - 16 * Math.sin(theta);
  const by = py + 0.55 * len * Math.sin(theta) - 16 * Math.cos(theta);

  return (
    <svg viewBox="0 0 340 260" className="h-64 w-full rounded-xl bg-slate-50/70">
      <ArrowMarkerDefs />
      <polygon
        points={`${sx},${sy} ${px},${py} ${px},235 ${sx},235`}
        fill="#e2e8f0"
        stroke="#475569"
        strokeWidth="2"
      />
      <circle cx={px + 8} cy={py - 6} r={12} fill="#cbd5e1" stroke="#0f172a" strokeWidth="2" />

      <line x1={bx} y1={by} x2={px + 4} y2={py - 16} stroke="#0f172a" strokeWidth="2" />
      <line x1={px + 20} y1={py - 6} x2={px + 20} y2={165} stroke="#0f172a" strokeWidth="2" />

      <g transform={`translate(${bx}, ${by}) rotate(${-result.incline_deg})`}>
        <rect x={-20} y={-14} width={40} height={28} rx={4} fill="#fff" stroke="#0f172a" strokeWidth="2" />
        <text x={0} y={4} textAnchor="middle" fontSize="10" fontWeight="700">
          m₁ {result.mass1_kg}kg
        </text>
      </g>

      <line
        x1={bx}
        y1={by}
        x2={bx + 42 * Math.cos(theta)}
        y2={by - 42 * Math.sin(theta)}
        stroke="#059669"
        strokeWidth="2.2"
        markerEnd="url(#vec-emerald)"
      />
      <text
        x={bx + 46 * Math.cos(theta)}
        y={by - 46 * Math.sin(theta) - 4}
        fontSize="11"
        fontWeight="700"
        fill="#047857"
      >
        T
      </text>

      <rect x={px} y={165} width={40} height={32} rx={4} fill="#fff" stroke="#0f172a" strokeWidth="2" />
      <text x={px + 20} y={185} textAnchor="middle" fontSize="10" fontWeight="700">
        m₂ {result.mass2_kg}kg
      </text>
      <line x1={px + 20} y1={165} x2={px + 20} y2={125} stroke="#059669" strokeWidth="2.2" markerEnd="url(#vec-emerald)" />
      <text x={px + 27} y={135} fontSize="11" fontWeight="700" fill="#047857">T</text>
      <line x1={px + 20} y1={197} x2={px + 20} y2={236} stroke="#e11d48" strokeWidth="2.2" markerEnd="url(#vec-rose)" />
      <text x={px + 27} y={234} fontSize="10" fontWeight="700" fill="#be123c">m₂g</text>
    </svg>
  );
}

function ProjectileSvg({
  result,
}: {
  result: NonNullable<MechanicsAnalyzeResponse["projectile_2d"]>;
}) {
  const padL = 36;
  const padR = 20;
  const padT = 22;
  const padB = 30;
  const w = 340 - padL - padR;
  const h = 260 - padT - padB;

  const maxX = Math.max(10, result.range_m * 1.08);
  const maxY = Math.max(6, result.max_height_m * 1.18);

  const toSvgX = (x: number) => padL + (x / maxX) * w;
  const toSvgY = (y: number) => padT + h - (y / maxY) * h;

  const polyPoints = result.trajectory_points
    .map(([px, py]) => `${toSvgX(px).toFixed(1)},${toSvgY(py).toFixed(1)}`)
    .join(" ");

  const curX = toSvgX(result.x_at_t_m);
  const curY = toSvgY(result.y_at_t_m);

  const vScale = 1.4;
  const vxEnd = curX + result.vx_at_t_ms * vScale;
  const vyEnd = curY - result.vy_at_t_ms * vScale;

  return (
    <svg viewBox="0 0 340 260" className="h-64 w-full rounded-xl bg-slate-50/70">
      <ArrowMarkerDefs />
      <line x1={padL} y1={padT + h} x2={padL + w} y2={padT + h} stroke="#64748b" strokeWidth="1.8" />
      <line x1={padL} y1={padT} x2={padL} y2={padT + h} stroke="#64748b" strokeWidth="1.8" />

      <polyline fill="none" stroke="#0f172a" strokeWidth="2.2" points={polyPoints} />

      <circle cx={curX} cy={curY} r={5.5} fill="#2563eb" stroke="#ffffff" strokeWidth="1.5" />

      <line
        x1={curX}
        y1={curY}
        x2={vxEnd}
        y2={vyEnd}
        stroke="#2563eb"
        strokeWidth="2.2"
        markerEnd="url(#vec-blue)"
      />
      <text x={vxEnd + 4} y={vyEnd - 4} fontSize="10" fontWeight="700" fill="#1d4ed8">
        v(t)
      </text>

      <text x={padL + w - 45} y={padT + h + 18} fontSize="10" fill="#475569">
        x ({result.range_m.toFixed(1)}m)
      </text>
      <text x={6} y={padT + 10} fontSize="10" fill="#475569">
        y ({result.max_height_m.toFixed(1)}m)
      </text>
    </svg>
  );
}
