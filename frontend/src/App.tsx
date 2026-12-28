import { connect, disconnect, hasStoredToken, isLocalAutoAccess } from "@/services/casApi";
import { useEffect, useRef, useState } from "react";
import {
  Compass,
  BookOpen,
  Home,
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
import { IntegrationLab } from "@/curriculum/pre-uni/labs/IntegrationLab";
import { Pure3GeometryLab } from "@/curriculum/pre-uni/labs/Pure3GeometryLab";
import { MechanicsLab } from "@/curriculum/pre-uni/labs/MechanicsLab";
import { StatisticsLab } from "@/curriculum/pre-uni/labs/StatisticsLab";
import { LinearAlgebra3DLab } from "@/curriculum/university/labs/LinearAlgebra3DLab";
import { Multivariable3DLab } from "@/curriculum/university/labs/Multivariable3DLab";
import { DifferentialEquationsLab } from "@/curriculum/university/labs/DifferentialEquationsLab";
import { FourierPdeLab } from "@/curriculum/university/labs/FourierPdeLab";
import { ComplexAnalysisLab } from "@/curriculum/university/labs/ComplexAnalysisLab";
import type { PreUniModuleId } from "@/types/math";
import { LearningCentre } from "@/curriculum/cambridge-9709/LearningCentre";
import type { PaperId } from "@/curriculum/cambridge-9709/curriculum";
import { practiceDestination, revealPracticeTarget } from "@/engine/practiceNavigation";
import { StudentAcademyDashboard } from "@/components/StudentAcademyDashboard";
import "./App.css";
import "./academy-theme.css";
import { readAppearance, saveAppearance, resolveAppearance, isAppearance, type Appearance } from "./engine/appearance";

type ActiveTab =
  | "dashboard"
  | "learn"
  | "lab"
  | "solver"
  | "scratchpad"
  | "legacy"
  | "exam"
  | "mastery";
export type ActiveLab =
  | "module2_functions"
  | "module4_trig"
  | "module7_calculus"
  | "alevel_p1_p3_integration"
  | "alevel_p3_vectors_argand"
  | "alevel_m1_mechanics"
  | "alevel_s1_stats"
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
  { id: "module2_functions", track: "pre-uni", badge: "P1", label: "Functions (2D)" },
  { id: "module4_trig", track: "pre-uni", badge: "P1/P3", label: "Unit Circle (2D)" },
  { id: "module7_calculus", track: "pre-uni", badge: "P1/P3", label: "Derivatives (2D)" },
  { id: "alevel_p1_p3_integration", track: "pre-uni", badge: "P1/P3", label: "Integration & 3D Volumes" },
  { id: "alevel_p3_vectors_argand", track: "pre-uni", badge: "9709 P3", label: "3D Vectors & Argand" },
  { id: "alevel_m1_mechanics", track: "pre-uni", badge: "9709 M1", label: "Mechanics (2D)" },
  { id: "alevel_s1_stats", track: "pre-uni", badge: "9709 S1", label: "Statistics (2D)" },
  { id: "uni_linalg_3d", track: "university", badge: "Uni", label: "Linear Algebra (3D)" },
  { id: "uni_multivar_3d", track: "university", badge: "Uni", label: "Multivariable (3D)" },
  { id: "uni_ode_2d", track: "university", badge: "Uni", label: "ODEs & Vector Fields" },
  { id: "uni_fourier_pde", track: "university", badge: "Uni", label: "Fourier & PDEs" },
  { id: "uni_complex_2d", track: "university", badge: "Uni", label: "Complex Analysis" },
];
export default function App() {
  const [appearance, setAppearance] = useState<Appearance>(() => readAppearance());
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => { document.documentElement.dataset.kuffmathTheme = resolveAppearance(appearance, media.matches); };
    apply();
    if (appearance === "system") media.addEventListener("change", apply);
    return () => { media.removeEventListener("change", apply); delete document.documentElement.dataset.kuffmathTheme; };
  }, [appearance]);
  const appearanceControl = (
    <label className="academy-appearance kmt-no-print">
      <span>Appearance</span>
      <select value={appearance} onChange={event => { const value = event.target.value; if (isAppearance(value)) { setAppearance(value); saveAppearance(value); } }}>
        <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
      </select>
    </label>
  );
  const [casNode, setCasNode] = useState<CasNodeSource>(() => getCasNode());
  useEffect(() => subscribeCasNode(setCasNode), []);

  const [learningPaper, setLearningPaper] = useState<PaperId>("1");
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [activeLab, setActiveLab] = useState<ActiveLab>("module2_functions");
  const [labTrack, setLabTrack] = useState<LabTrackFilter>("pre-uni");
  const [scratchpadModule, setScratchpadModule] = useState<PreUniModuleId>("alevel_p1_pure");
  const [scratchpadTopic, setScratchpadTopic] = useState("mixed");
  const [practiceEntry, setPracticeEntry] = useState(0);
  const mainRef = useRef<HTMLElement>(null);

  const handlePracticeFromMastery = (mod: PreUniModuleId, topic = "mixed") => {
    const next = practiceDestination(mod, topic);
    setScratchpadModule(next.module);
    setScratchpadTopic(next.topic);
    setPracticeEntry(n => n + 1);
    setActiveTab(next.mode === "cambridge" ? "scratchpad" : "legacy");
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

  const localAutoAccess = isLocalAutoAccess();
  const [connected, setConnected] = useState<boolean>(() => localAutoAccess || hasStoredToken());
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!connected) return;
    if (!localAutoAccess && !hasStoredToken()) return;
    let active = true;
    let checking = false;
    let timer: number | undefined;
    let delay = 3000;

    // Retry only authenticated session checks. Never replay a calculation.
    const refresh = async () => {
      if (checking) return;
      window.clearTimeout(timer);
      checking = true;
      await checkBackendHealth();
      checking = false;
      if (!active) return;
      if (!localAutoAccess && !hasStoredToken()) {
        setConnected(false);
        setNotice("Session expired. Please enter your access token.");
      } else if (getCasNode() === "offline") {
        timer = window.setTimeout(refresh, delay);
        delay = Math.min(delay * 2, 30000);
      }
    };
    const unsubscribe = subscribeCasNode(node => {
      window.clearTimeout(timer);
      if (node === "offline" && !checking) timer = window.setTimeout(refresh, delay);
      if (node !== "offline") delay = 3000;
    });
    if (getCasNode() === "offline") void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      unsubscribe();
      window.clearTimeout(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [connected, localAutoAccess]);
  useEffect(() => {
    if (connected && (activeTab === "scratchpad" || activeTab === "legacy" || activeTab === "mastery")) {
      revealPracticeTarget(mainRef.current);
    }
  }, [activeTab, practiceEntry, connected]);
  if (!connected) return (
    <main className="max-w-md mx-auto p-6">
      <h1 className="text-xl font-bold">KuffMath · Private workbench</h1>
      {appearanceControl}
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
      <button type="button" onClick={() => setConnected(true)}>Continue offline</button>
    </main>
  );
  const isLocalM1 = casNode === "local-m1";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-[1400px] px-3 pt-3 pb-10 sm:px-6 sm:pt-4">
        <header className="mb-5 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-xs sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="academy-parent-brand"><img src={`${import.meta.env.BASE_URL}kufftech-brand/kufftech-suites-icon.png`} alt="" width="30" height="30" /><KuffTechSuiteBadge /></div>
              <div className="academy-product-brand"><img src={`${import.meta.env.BASE_URL}kufftech-brand/kuffmath-academy-icon.png`} alt="" width="58" height="58" />
                <div className="min-w-0"><h1 className="mt-1 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">KuffMath Academy</h1>
                <p className="text-sm text-slate-600">Understand. Master. Apply.</p></div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {appearanceControl}
              <span role="status" className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${isLocalM1 ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${isLocalM1 ? "bg-emerald-500" : "bg-amber-500"}`} />
                {isLocalM1 ? "Calculation service ready" : "Calculation service unavailable"}
              </span>
              {localAutoAccess && <div className="flex items-center gap-2"><span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-full bg-slate-900 font-bold text-white">J</span><span className="text-sm font-semibold">Jayden<span className="block text-xs font-normal text-slate-500">Local student workspace</span></span></div>}
            </div>
          </div>
          <nav aria-label="Learning activities" className="mt-4 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-3 sm:grid-cols-4 xl:grid-cols-8">
            {([
              { id: "dashboard", label: "Home", Icon: Home },
              { id: "learn", label: "Learn", Icon: BookOpen },
              { id: "scratchpad", label: "Question Banks", Icon: Calculator },
              { id: "lab", label: "Visual Labs", Icon: Compass },
              { id: "exam", label: "Examinations", Icon: FileCheck2 },
              { id: "mastery", label: "My Progress", Icon: BarChart3 },
              { id: "solver", label: "Problem Solver", Icon: Calculator },
              { id: "legacy", label: "Other Practice", Icon: Layers },
            ] as const).map(({ id, label, Icon }) => <button key={id} type="button" aria-current={activeTab === id ? "page" : undefined} onClick={() => { if (id === activeTab) return; if (id === "scratchpad") handlePracticeFromMastery("alevel_p1_pure"); else if (id === "legacy") handlePracticeFromMastery("all"); else setActiveTab(id); }} className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-center text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${activeTab === id ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-700 hover:bg-slate-200"}`}><Icon size={16} className="shrink-0" aria-hidden="true" /><span>{label}</span></button>)}
          </nav>
        </header>

        <main ref={mainRef} tabIndex={-1}>
          {localAutoAccess ? (
            <p className="mb-2 text-xs text-slate-600">Private local workspace · this device only</p>
          ) : (
            <button type="button" onClick={() => { disconnect(); setConnected(false); }}>Disconnect</button>
          )}
          {activeTab === "dashboard" && (
            <StudentAcademyDashboard
              personalized={localAutoAccess}
              casOnline={isLocalM1}
              onLearn={(paper) => { setLearningPaper(paper); setActiveTab("learn"); }}
              onPractice={handlePracticeFromMastery}
              onActivity={(tab) => { if (tab === "scratchpad") handlePracticeFromMastery("alevel_p1_pure"); else setActiveTab(tab); }}
              onMechanicsLab={() => { setLabTrack("pre-uni"); setActiveLab("alevel_m1_mechanics"); setActiveTab("lab"); }}
            />
          )}

          {activeTab === "learn" && (
            <LearningCentre
              initialPaper={learningPaper}
              casOnline={isLocalM1}
              onPractice={handlePracticeFromMastery}
              onDashboard={() => setActiveTab("dashboard")}
              onOpenLab={(labId) => {
                const meta = LAB_ITEMS.find((item) => item.id === labId);
                if (meta) setLabTrack(meta.track);
                setActiveLab(labId);
                setActiveTab("lab");
              }}
            />
          )}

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
              {activeLab === "alevel_p1_p3_integration" && <IntegrationLab />}
              {activeLab === "alevel_p3_vectors_argand" && <Pure3GeometryLab />}
              {activeLab === "alevel_m1_mechanics" && <MechanicsLab />}
              {activeLab === "alevel_s1_stats" && <StatisticsLab />}
              {activeLab === "uni_linalg_3d" && <LinearAlgebra3DLab />}
              {activeLab === "uni_multivar_3d" && <Multivariable3DLab />}
              {activeLab === "uni_ode_2d" && <DifferentialEquationsLab />}
              {activeLab === "uni_fourier_pde" && <FourierPdeLab />}
              {activeLab === "uni_complex_2d" && <ComplexAnalysisLab />}
            </>
          )}

          {activeTab === "solver" && <CustomSolverWorkbench />}

          {activeTab === "scratchpad" && (
            <StepScratchpad key={`cambridge-${practiceEntry}`} initialModule={scratchpadModule} initialTopic={scratchpadTopic} practiceMode="cambridge" />
          )}
          {activeTab === "legacy" && <StepScratchpad key={`legacy-${practiceEntry}`} initialModule={scratchpadModule} practiceMode="legacy" />}
          {activeTab === "exam" && <ExamSimulator />}
          {activeTab === "mastery" && (
            <MasteryDashboard onPracticeModule={handlePracticeFromMastery} onCambridgePractice={handlePracticeFromMastery} />
          )}
        </main>

        <KuffTechLegalFooter />
      </div>
    </div>
  );
}
