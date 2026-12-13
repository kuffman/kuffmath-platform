import { getCasNode, subscribeCasNode, type CasNodeSource } from "./services/casApi";
import { KuffTechSuiteBadge, KuffTechLegalFooter } from "@/components/KuffTechLegalFooter";
import { useEffect, useState } from "react";
import { Compass, Calculator, FileCheck2, BarChart3 } from "lucide-react";
import { StepScratchpad } from "@/components/StepScratchpad";
import { ExamSimulator } from "@/components/ExamSimulator";
import { MasteryDashboard } from "@/components/MasteryDashboard";
import { FunctionTransformationLab } from "@/curriculum/pre-uni/labs/FunctionTransformationLab";
import { UnitCircleLab } from "@/curriculum/pre-uni/labs/UnitCircleLab";
import { SecantTangentLab } from "@/curriculum/pre-uni/labs/SecantTangentLab";
import { LinearAlgebra3DLab } from "@/curriculum/university/labs/LinearAlgebra3DLab";
import { Multivariable3DLab } from "@/curriculum/university/labs/Multivariable3DLab";
import { DifferentialEquationsLab } from "@/curriculum/university/labs/DifferentialEquationsLab";
import { FourierPdeLab } from "@/curriculum/university/labs/FourierPdeLab";
import { ComplexAnalysisLab } from "@/curriculum/university/labs/ComplexAnalysisLab";
import { checkBackendHealth } from "@/services/casApi";
import type { PreUniModuleId } from "@/types/math";
import "./App.css";

type ActiveTab = "lab" | "scratchpad" | "exam" | "mastery";
type ActiveLab =
  | "module2_functions"
  | "module4_trig"
  | "module7_calculus"
  | "uni_linalg_3d"
  | "uni_multivar_3d"
  | "uni_ode_2d"
  | "uni_fourier_pde"
  | "uni_complex_2d";

export default function App() {
  const [casOnline, setCasOnline] = useState<boolean>(false);
  const [casNode, setCasNode] = useState<CasNodeSource>(() => getCasNode());
  useEffect(() => subscribeCasNode(setCasNode), []);
  const [activeTab, setActiveTab] = useState<ActiveTab>("lab");
  const [activeLab, setActiveLab] = useState<ActiveLab>("uni_ode_2d");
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

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div>
          <KuffTechSuiteBadge />
          <h1 className="brand-title">KuffMath — Mathematics Workbench</h1>
          <p className="brand-subtitle">
            Pre-University &amp; University STEM Symbolic + 2D/3D Visual Engine
          </p>
        </div>

        <div className="header-actions">
          <nav className="mode-nav" aria-label="Workspace mode">
            <button
              type="button"
              className={`mode-btn ${activeTab === "lab" ? "active" : ""}`}
              onClick={() => setActiveTab("lab")}
            >
              <Compass size={16} />
              Visual Labs
            </button>
            <button
              type="button"
              className={`mode-btn ${activeTab === "scratchpad" ? "active" : ""}`}
              onClick={() => setActiveTab("scratchpad")}
            >
              <Calculator size={16} />
              Step Verifier
            </button>
            <button
              type="button"
              className={`mode-btn ${activeTab === "exam" ? "active" : ""}`}
              onClick={() => setActiveTab("exam")}
            >
              <FileCheck2 size={16} />
              Exam Simulator
            </button>
            <button
              type="button"
              className={`mode-btn ${activeTab === "mastery" ? "active" : ""}`}
              onClick={() => setActiveTab("mastery")}
            >
              <BarChart3 size={16} />
              Readiness
            </button>
          </nav>

          <div
          className={`status-pill ${casOnline ? "online" : ""}`}
          title={
            casOnline
              ? casNode === "cloud-fallback"
                ? "Connected to Google Cloud Run Fallback (europe-west1)"
                : "Connected to KuffTech-M1-Server (Local Node)"
              : "SymPy CAS Unreachable"
          }
        >
          <span className="status-dot" />
          {casOnline && casNode === "cloud-fallback"
            ? "SymPy CAS · Cloud Fallback"
            : casOnline && casNode === "local-m1"
              ? "SymPy CAS · Local M1"
              : "CAS Offline"}
        </div>
        </div>
      </header>

      <main>
        {activeTab === "lab" && (
          <>
            <div className="lab-switcher-bar" role="tablist" aria-label="Interactive Visual Labs">
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "module2_functions"}
                className={`tab-btn ${activeLab === "module2_functions" ? "active" : ""}`}
                onClick={() => setActiveLab("module2_functions")}
              >
                M2: Functions (2D)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "module4_trig"}
                className={`tab-btn ${activeLab === "module4_trig" ? "active" : ""}`}
                onClick={() => setActiveLab("module4_trig")}
              >
                M4: Unit Circle (2D)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "module7_calculus"}
                className={`tab-btn ${activeLab === "module7_calculus" ? "active" : ""}`}
                onClick={() => setActiveLab("module7_calculus")}
              >
                M7: Calculus (2D)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "uni_linalg_3d"}
                className={`tab-btn ${activeLab === "uni_linalg_3d" ? "active" : ""}`}
                onClick={() => setActiveLab("uni_linalg_3d")}
              >
                Uni: Linear Algebra (3D)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "uni_multivar_3d"}
                className={`tab-btn ${activeLab === "uni_multivar_3d" ? "active" : ""}`}
                onClick={() => setActiveLab("uni_multivar_3d")}
              >
                Uni: Multivariable (3D)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "uni_ode_2d"}
                className={`tab-btn ${activeLab === "uni_ode_2d" ? "active" : ""}`}
                onClick={() => setActiveLab("uni_ode_2d")}
              >
                Uni: ODEs &amp; Vector Fields
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "uni_fourier_pde"}
                className={`tab-btn ${activeLab === "uni_fourier_pde" ? "active" : ""}`}
                onClick={() => setActiveLab("uni_fourier_pde")}
              >
                Uni: Fourier &amp; PDEs
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "uni_complex_2d"}
                className={`tab-btn ${activeLab === "uni_complex_2d" ? "active" : ""}`}
                onClick={() => setActiveLab("uni_complex_2d")}
              >
                Uni: Complex Analysis
              </button>
            </div>

            {activeLab === "module2_functions" && <FunctionTransformationLab />}
            {activeLab === "module4_trig" && <UnitCircleLab />}
            {activeLab === "module7_calculus" && <SecantTangentLab />}
            {activeLab === "uni_linalg_3d" && <LinearAlgebra3DLab />}
            {activeLab === "uni_multivar_3d" && <Multivariable3DLab />}
            {activeLab === "uni_ode_2d" && <DifferentialEquationsLab />}
            {activeLab === "uni_fourier_pde" && <FourierPdeLab />}
            {activeLab === "uni_complex_2d" && <ComplexAnalysisLab />}
          </>
        )}

        {activeTab === "scratchpad" && <StepScratchpad initialModule={scratchpadModule} />}
        {activeTab === "exam" && <ExamSimulator />}
        {activeTab === "mastery" && (
          <MasteryDashboard onPracticeModule={handlePracticeFromMastery} />
        )}
      </main>
      <KuffTechLegalFooter />
    </div>
  );
}
