import type { PreUniModuleId } from "@/types/math";
import { useState } from "react";
import { isLocalAutoAccess } from "@/services/casApi";
import { CambridgeProgressPanel } from "./CambridgeProgressPanel";
import { GraduationCap, ArrowUpRight, RotateCcw, CheckCircle2, Printer } from "lucide-react";
import {
  computeUniversityReadiness,
  loadBktState,
  MODULE_METADATA,
  resetBktState,
  type BKTState,
  type ConcreteModuleId,
} from "@/engine/mastery/bktClient";

interface MasteryDashboardProps {
  onPracticeModule: (moduleId: ConcreteModuleId) => void;
  onCambridgePractice?: (module: PreUniModuleId, topic: string) => void;
}

export function MasteryDashboard({ onPracticeModule, onCambridgePractice }: MasteryDashboardProps) {
  const [bktState, setBktState] = useState<BKTState>(() => loadBktState());
  const readiness = computeUniversityReadiness(bktState);

  const handleReset = () => {
    setBktState(resetBktState());
  };

  return (
    <section className="scratchpad-container">
      {isLocalAutoAccess() && <><CambridgeProgressPanel onPractice={onCambridgePractice} /></>}
      <div className="workspace-card">
        <div className="card-header">
          <span className="module-badge">Bayesian Knowledge Tracing • Mastery Telemetry</span>
          <div className="kmt-no-print" style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" className="hint-toggle-btn" onClick={() => window.print()}>
              <Printer size={14} />
              Export Readiness PDF
            </button>
            <button type="button" className="hint-toggle-btn" onClick={handleReset}>
              <RotateCcw size={14} />
              Reset Mastery Data
            </button>
          </div>
        </div>

        <h2 className="problem-title">University STEM Readiness &amp; Module Mastery</h2>
        <p className="problem-prompt">
          Every verified answer in the Step Verifier and Exam Simulator updates your mastery probability{" "}
          <strong>P(L)</strong> across the 8 pre-university modules, unlocking readiness for university
          Linear Algebra and Advanced Calculus.
        </p>

        {/* University Bridge Readiness Cards */}
        <div className="readiness-grid">
          <div className="readiness-card">
            <div className="readiness-top">
              <GraduationCap size={18} />
              <span>Overall Pre-Uni Mastery</span>
            </div>
            <div className="readiness-score">{readiness.overallPct}%</div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${readiness.overallPct}%` }} />
            </div>
          </div>

          <div className="readiness-card">
            <div className="readiness-top">
              <GraduationCap size={18} />
              <span>Linear Algebra Bridge Readiness</span>
            </div>
            <div className="readiness-score">{readiness.linearAlgebraPct}%</div>
            <div className="progress-track">
              <div
                className="progress-fill la-fill"
                style={{ width: `${readiness.linearAlgebraPct}%` }}
              />
            </div>
            <span className="bridge-sub">Requires Modules 1, 2, 5 &amp; 6</span>
          </div>

          <div className="readiness-card">
            <div className="readiness-top">
              <GraduationCap size={18} />
              <span>Advanced Calculus Bridge Readiness</span>
            </div>
            <div className="readiness-score">{readiness.advancedCalculusPct}%</div>
            <div className="progress-track">
              <div
                className="progress-fill calc-fill"
                style={{ width: `${readiness.advancedCalculusPct}%` }}
              />
            </div>
            <span className="bridge-sub">Requires Modules 2, 3, 4, 7 &amp; 8</span>
          </div>
        </div>

        {/* 8-Module Mastery Matrix */}
        <div className="mastery-list">
          {MODULE_METADATA.map((mod) => {
            const rec = bktState[mod.id];
            const pct = Math.round(rec.pKnown * 100);
            const isMastered = pct >= 85;

            return (
              <div key={mod.id} className="mastery-row">
                <div className="mastery-info">
                  <div className="mastery-title-line">
                    <strong>
                      {mod.shortTitle}: {mod.fullTitle}
                    </strong>
                    {isMastered && (
                      <span className="mastered-chip">
                        <CheckCircle2 size={13} /> Mastered
                      </span>
                    )}
                  </div>
                  <div className="mastery-meta">
                    <span>Feeds: {mod.feedsUniversityTrack}</span>
                    <span>•</span>
                    <span>
                      Accuracy: {rec.correctCount}/{rec.attempts} attempts
                    </span>
                  </div>
                </div>

                <div className="mastery-bar-area">
                  <div className="mastery-pct-label">{pct}%</div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${isMastered ? "mastered-fill" : ""}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="practice-node-btn"
                  onClick={() => onPracticeModule(mod.id)}
                >
                  Practice
                  <ArrowUpRight size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
