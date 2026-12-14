import { connect, disconnect, hasStoredToken, restoreSession } from "@/services/casApi";
import { useEffect, useState } from "react";
import {
  Compass,
  Calculator,
  FileCheck2,
  BarChart3,
  Layers,
} from "lucide-react";
import {
  checkBackendHealth,
  getCasNode,
  subscribeCasNode,
  type CasNodeSource,
} from "./services/casApi";
import {
  KuffTechSuiteBadge,
  KuffTechLegalFooter,
} from "@/components/KuffTechLegalFooter";
import { StepScratchpad } from "@/components/StepScratchpad";
import { CustomSolverWorkbench } from "@/components/CustomSolverWorkbench";
import { ExamSimulator } from "@/components/ExamSimulator";
import { MasteryDashboard } from "@/components/MasteryDashboard";
import { FunctionTransformationLab } from "@/curriculum/pre-uni/labs/FunctionTransformationLab";
import { UnitCircleLab } from "@/curriculum/pre-uni/labs/UnitCircleLab";
import { SecantTangentLab } from "@/curriculum/pre-uni/labs/SecantTangentLab";
import { MechanicsLab } from "@/curriculum/pre-uni/labs/MechanicsLab";
import { LinearAlgebra3DLab } from "@/curriculum/university/labs/LinearAlgebra3DLab";
import { Multivariable3DLab } from "@/curriculum/university/labs/Multivariable3DLab";
import { DifferentialEquationsLab } from "@/curriculum/university/labs/DifferentialEquationsLab";
import { FourierPdeLab } from "@/curriculum/university/labs/FourierPdeLab";
import { ComplexAnalysisLab } from "@/curriculum/university/labs/ComplexAnalysisLab";
import type { PreUniModuleId } from "@/types/math";
import "./App.css";

type ActiveTab = "lab" | "solver" | "scratchpad" | "exam" | "mastery";
type ActiveLab =
  | "module2_functions"
  | "module4_trig"
  | "module7_calculus"
  | "alevel_m1_mechanics"
  | "uni_linalg_3d"
  | "uni_multivar_3d"
  | "uni_ode_2d"
  | "uni_fourier_pde"
  | "uni_complex_2d";
type LabTrackFilter = "all" | "pre-uni" | "university";

interface LabNavItem {
  id: ActiveLab;
  track: "pre-uni" | "university";
  badge: string;
  label: string;
}

const LAB_ITEMS: LabNavItem[] = [
  { id: "module2_functions", track: "pre-uni", badge: "M2", label: "Functions (2D)" },
  { id: "module4_trig", track: "pre-uni", badge: "M4", label: "Unit Circle (2D)" },
  { id: "module7_calculus", track: "pre-uni", badge: "M7", label: "Calculus (2D)" },
  { id: "alevel_m1_mechanics", track: "pre-uni", badge: "9709 M1", label: "Mechanics (2D)" },
  { id: "uni_linalg_3d", track: "university", badge: "Uni", label: "Linear Algebra (3D)" },
  { id: "uni_multivar_3d", track: "university", badge: "Uni", label: "Multivariable (3D)" },
  { id: "uni_ode_2d", track: "university", badge: "Uni", label: "ODEs & Vector Fields" },
  { id: "uni_fourier_pde", track: "university", badge: "Uni", label: "Fourier & PDEs" },
  { id: "uni_complex_2d", track: "university", badge: "Uni", label: "Complex Analysis" },
];

export default function App() {
  const [casOnline, setCasOnline] = useState<boolean>(false);
  const [casNode, setCasNode] = useState<CasNodeSource>(() => getCasNode());
  useEffect(() => subscribeCasNode(setCasNode), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>("lab");
  const [activeLab, setActiveLab] = useState<ActiveLab>("uni_ode_2d");
  const [labTrack, setLabTrack] = useState<LabTrackFilter>("all");
  const [scratchpadModule, setScratchpadModule] = useState<PreUniModuleId>("all");

  useEffect(() => {
    const refreshHealth = () => {
      checkBackendHealth().then(setCasOnline);
    };
    refreshHealth();
    window.addEventListener("focus", refreshHealth);
    return () => window.removeEventListener("focus", refreshHealth);
  }, []);

  const handlePracticeFromMastery = (mod: PreUniModuleId) => {
    setScratchpadModule(mod);
    setActiveTab("scratchpad");
  };

  const handleTrackChange = (nextTrack: LabTrackFilter) => {
    setLabTrack(nextTrack);
    if (nextTrack !== "all") {
      const currentMeta = LAB_ITEMS.find((item) => item.id === activeLab);
      if (currentMeta && currentMeta.track !== nextTrack) {
        const firstInTrack = LAB_ITEMS.find((item) => item.track === nextTrack);
        if (firstInTrack) {
          setActiveLab(firstInTrack.id);
        }
      }
    }
  };

  const visibleLabs =
    labTrack === "all"
      ? LAB_ITEMS
      : LAB_ITEMS.filter((item) => item.track === labTrack);

  const [connected, setConnected] = useState<boolean>(() => hasStoredToken());
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!hasStoredToken()) return;
    let active = true;
    restoreSession().then((status) => {
      if (!active) return;
      if (status === "invalid") {
        setConnected(false);
        setNotice("Session expired. Please enter your access token.");
      }
    });
    return () => {
      active = false;
    };
  }, []);
  if (!connected) return (
    <main className="max-w-md mx-auto p-6">
      <h1 className="text-xl font-bold">KuffMath · Private workbench</h1>
      <form className="grid gap-3 mt-4" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        const value = String(new FormData(form).get("access") ?? "");
        form.reset();
        try {
          if (await connect(value)) { setConnected(true); return; }
        } catch { /* keep credentials out of error messages */ }
        setNotice("Access unavailable. Check your token and connection.");
      }}>
        <label>Access token <input className="border rounded p-2" type="password" name="access" required autoComplete="off" /></label>
        <button className="rounded bg-slate-900 text-white p-2">Connect</button>
        <span role="status">{notice}</span>
      </form>
      <button onClick={() => setConnected(true)}>Continue offline</button>
    </main>
  );
  const isLocalM1 = casOnline && casNode === "local-m1";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-[1400px] px-3 pt-3 pb-10 sm:px-6 sm:pt-4">
        {/* Compact Top Workbench Header */}
        <header className="mb-3 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-xs backdrop-blur sm:px-5 sm:py-3.5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Brand & Ecosystem Identity */}
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <KuffTechSuiteBadge />
                {/* Mobile-only inline CAS pill */}
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium sm:hidden ${
                    isLocalM1
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isLocalM1
                          ? "bg-emerald-500"
                          : "bg-rose-500"
                    }`}
                  />
                  {isLocalM1
                      ? "CAS · Local"
                      : "CAS Offline"}
                </div>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <h1 className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
                  KuffMath — Mathematics Workbench
                </h1>
                <p className="text-xs text-slate-500 sm:text-[13px]">
                  Pre-University &amp; University STEM Symbolic + 2D/3D Visual Engine
                </p>
              </div>
            </div>

            {/* Primary Mode Segmented Control & Desktop CAS Node Telemetry */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-start lg:justify-end">
              <nav
                aria-label="Workspace mode"
                className="flex w-full overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 sm:w-auto"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab("lab")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition sm:text-[13px] ${
                    activeTab === "lab"
                      ? "bg-white font-semibold text-slate-950 shadow-xs ring-1 ring-slate-900/5"
                      : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Compass size={15} />
                  <span>Visual Labs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("solver")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition sm:text-[13px] ${
                    activeTab === "solver"
                      ? "bg-white font-semibold text-slate-950 shadow-xs ring-1 ring-slate-900/5"
                      : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Calculator size={15} />
                  <span>CAS Solver</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("scratchpad")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition sm:text-[13px] ${
                    activeTab === "scratchpad"
                      ? "bg-white font-semibold text-slate-950 shadow-xs ring-1 ring-slate-900/5"
                      : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Calculator size={15} />
                  <span>Step Verifier</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("exam")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition sm:text-[13px] ${
                    activeTab === "exam"
                      ? "bg-white font-semibold text-slate-950 shadow-xs ring-1 ring-slate-900/5"
                      : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FileCheck2 size={15} />
                  <span>Exam Simulator</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("mastery")}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition sm:text-[13px] ${
                    activeTab === "mastery"
                      ? "bg-white font-semibold text-slate-950 shadow-xs ring-1 ring-slate-900/5"
                      : "font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <BarChart3 size={15} />
                  <span>Readiness</span>
                </button>
              </nav>

              {/* Desktop / Tablet CAS Status Pill */}
              <div
                title={
                  isLocalM1
                      ? "Connected to KuffTech-M1-Server (Local Node)"
                      : "SymPy CAS Unreachable"
                }
                className={`hidden shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold sm:inline-flex ${
                  isLocalM1
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isLocalM1
                        ? "bg-emerald-500"
                        : "bg-rose-500"
                  }`}
                />
                <span>
                  {isLocalM1
                      ? "SymPy CAS · Local"
                      : "CAS Offline"}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main>
          <button onClick={() => { disconnect(); setConnected(false); }}>Disconnect</button>
          {activeTab === "lab" && (
            <>
              {/* Single-Row Curriculum Track Filter + Visual Lab Rail */}
              <div className="mb-3 flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-2xs sm:flex-row sm:items-center">
                <div className="flex shrink-0 items-center gap-1 border-b border-slate-100 pb-2 sm:border-r sm:border-b-0 sm:pr-2.5 sm:pb-0">
                  <Layers size={14} className="mr-1 text-slate-400" />
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "pre-uni", label: "Pre-Uni" },
                      { id: "university", label: "University" },
                    ] as const
                  ).map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleTrackChange(track.id)}
                      className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                        labTrack === track.id
                          ? "bg-slate-200/80 font-semibold text-slate-900"
                          : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      }`}
                    >
                      {track.label}
                    </button>
                  ))}
                </div>

                <div
                  role="tablist"
                  aria-label="Interactive Visual Labs"
                  className="flex items-center gap-1.5 overflow-x-auto py-0.5"
                >
                  {visibleLabs.map((lab) => {
                    const selected = activeLab === lab.id;
                    return (
                      <button
                        key={lab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveLab(lab.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                          selected
                            ? "border-slate-900 bg-slate-900 text-white shadow-2xs"
                            : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white hover:text-slate-950"
                        }`}
                      >
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${
                            selected
                              ? "bg-white/15 text-white"
                              : lab.track === "pre-uni"
                                ? "bg-sky-100 text-sky-800"
                                : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {lab.badge}
                        </span>
                        <span>{lab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeLab === "module2_functions" && <FunctionTransformationLab />}
              {activeLab === "module4_trig" && <UnitCircleLab />}
              {activeLab === "module7_calculus" && <SecantTangentLab />}
              {activeLab === "alevel_m1_mechanics" && <MechanicsLab />}
              {activeLab === "uni_linalg_3d" && <LinearAlgebra3DLab />}
              {activeLab === "uni_multivar_3d" && <Multivariable3DLab />}
              {activeLab === "uni_ode_2d" && <DifferentialEquationsLab />}
              {activeLab === "uni_fourier_pde" && <FourierPdeLab />}
              {activeLab === "uni_complex_2d" && <ComplexAnalysisLab />}
            </>
          )}

          {activeTab === "solver" && <CustomSolverWorkbench />}

          {activeTab === "scratchpad" && (
            <StepScratchpad initialModule={scratchpadModule} />
          )}
          {activeTab === "exam" && <ExamSimulator />}
          {activeTab === "mastery" && (
            <MasteryDashboard onPracticeModule={handlePracticeFromMastery} />
          )}
        </main>

        <KuffTechLegalFooter />
      </div>
    </div>
  );
}
