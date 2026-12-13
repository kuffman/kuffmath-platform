import { useEffect, useState } from "react";
import { Compass, Calculator, FileCheck2, BarChart3 } from "lucide-react";
import { StepScratchpad } from "@/components/StepScratchpad";
import { ExamSimulator } from "@/components/ExamSimulator";
import { MasteryDashboard } from "@/components/MasteryDashboard";
import { FunctionTransformationLab } from "@/curriculum/pre-uni/labs/FunctionTransformationLab";
import { UnitCircleLab } from "@/curriculum/pre-uni/labs/UnitCircleLab";
import { SecantTangentLab } from "@/curriculum/pre-uni/labs/SecantTangentLab";
import { checkBackendHealth } from "@/services/casApi";
import type { PreUniModuleId } from "@/types/math";
import "./App.css";

type ActiveTab = "lab" | "scratchpad" | "exam" | "mastery";
type ActiveLab = "module2_functions" | "module4_trig" | "module7_calculus";

export default function App() {
  const [casOnline, setCasOnline] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("lab");
  const [activeLab, setActiveLab] = useState<ActiveLab>("module7_calculus");
  const [scratchpadModule, setScratchpadModule] = useState<PreUniModuleId>("all");

  useEffect(() => {
    checkBackendHealth().then(setCasOnline);
  }, []);

  const handlePracticeFromMastery = (mod: PreUniModuleId) => {
    setScratchpadModule(mod);
    setActiveTab("scratchpad");
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div>
          <h1 className="brand-title">KuffMath — Pre-University Workbench</h1>
          <p className="brand-subtitle">
            Interactive Symbolic Verification &amp; Visual Mathematics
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
              2D Labs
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

          <div className={`status-pill ${casOnline ? "online" : ""}`}>
            <span className="status-dot" />
            {casOnline ? "SymPy CAS Online" : "CAS Offline"}
          </div>
        </div>
      </header>

      <main>
        {activeTab === "lab" && (
          <>
            <div className="lab-switcher-bar" role="tablist" aria-label="Interactive 2D Labs">
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "module2_functions"}
                className={`tab-btn ${activeLab === "module2_functions" ? "active" : ""}`}
                onClick={() => setActiveLab("module2_functions")}
              >
                Module 2: Function Transformations
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "module4_trig"}
                className={`tab-btn ${activeLab === "module4_trig" ? "active" : ""}`}
                onClick={() => setActiveLab("module4_trig")}
              >
                Module 4: Unit Circle &amp; Trig Waves
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeLab === "module7_calculus"}
                className={`tab-btn ${activeLab === "module7_calculus" ? "active" : ""}`}
                onClick={() => setActiveLab("module7_calculus")}
              >
                Module 7: Secant-to-Tangent Calculus
              </button>
            </div>

            {activeLab === "module2_functions" && <FunctionTransformationLab />}
            {activeLab === "module4_trig" && <UnitCircleLab />}
            {activeLab === "module7_calculus" && <SecantTangentLab />}
          </>
        )}

        {activeTab === "scratchpad" && <StepScratchpad initialModule={scratchpadModule} />}
        {activeTab === "exam" && <ExamSimulator />}
        {activeTab === "mastery" && (
          <MasteryDashboard onPracticeModule={handlePracticeFromMastery} />
        )}
      </main>
    </div>
  );
}
