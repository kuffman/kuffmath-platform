import type { PreUniModuleId } from "@/types/math";
import { useState } from "react";
import { canUseCambridgeProgress } from "@/services/casApi";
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
  const showCambridge = canUseCambridgeProgress();
  const hasEvidence = (numbers: number[]) => MODULE_METADATA.some(mod => {
    const match = /^module_([1-8])_/.exec(mod.id);
    return match !== null && numbers.includes(Number(match[1])) && bktState[mod.id].attempts > 0;
  });
  const hasPreUniEvidence = hasEvidence([1,2,3,4,5,6,7,8]);
  const hasLinearEvidence = hasEvidence([1,2,5,6]);
  const hasCalculusEvidence = hasEvidence([2,3,4,7,8]);

  const handleReset = () => {
    if (window.confirm("Reset legacy readiness history in this browser? Cambridge practice history is separate.")) setBktState(resetBktState());
  };

  const legacy = (
      <div className="workspace-card min-w-0" style={{padding:"clamp(0.75rem, 2.5vw, 1.75rem)"}}>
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
          This separate legacy dashboard reports model-based readiness probabilities, not Cambridge question-bank results or exam grades. Initial model probabilities do not establish student achievement. Untested modules are shown as not yet assessed.
        </p>

        {/* University Bridge Readiness Cards */}
        <div className="readiness-grid" style={{gridTemplateColumns:"repeat(auto-fit, minmax(min(100%, 220px), 1fr))"}}>
          <div className="readiness-card">
            <div className="readiness-top">
              <GraduationCap size={18} />
              <span>Overall Pre-Uni estimate</span>
            </div>
            <div className="readiness-score">{hasPreUniEvidence ? `${readiness.overallPct}%` : "Not yet assessed"}</div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${hasPreUniEvidence ? readiness.overallPct : 0}%` }} />
            </div>
          </div>

          <div className="readiness-card">
            <div className="readiness-top">
              <GraduationCap size={18} />
              <span>Linear Algebra Bridge estimate</span>
            </div>
            <div className="readiness-score">{hasLinearEvidence ? `${readiness.linearAlgebraPct}%` : "Not yet assessed"}</div>
            <div className="progress-track">
              <div
                className="progress-fill la-fill"
                style={{ width: `${hasLinearEvidence ? readiness.linearAlgebraPct : 0}%` }}
              />
            </div>
            <span className="bridge-sub">Requires Modules 1, 2, 5 &amp; 6</span>
          </div>

          <div className="readiness-card">
            <div className="readiness-top">
              <GraduationCap size={18} />
              <span>Advanced Calculus Bridge estimate</span>
            </div>
            <div className="readiness-score">{hasCalculusEvidence ? `${readiness.advancedCalculusPct}%` : "Not yet assessed"}</div>
            <div className="progress-track">
              <div
                className="progress-fill calc-fill"
                style={{ width: `${hasCalculusEvidence ? readiness.advancedCalculusPct : 0}%` }}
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
            const isMastered = rec.attempts > 0 && pct >= 85;

            return (
              <div key={mod.id} className="mastery-row">
                <div className="mastery-info">
                  <div className="mastery-title-line">
                    <strong>
                      {mod.shortTitle}: {mod.fullTitle}
                    </strong>
                    {isMastered && (
                      <span className="mastered-chip">
                        <CheckCircle2 size={13} /> Estimated mastery
                      </span>
                    )}
                  </div>
                  <div className="mastery-meta">
                    <span>Feeds: {mod.feedsUniversityTrack}</span>
                    <span>•</span>
                    <span>
                      {rec.attempts ? `${rec.correctCount}/${rec.attempts} correct` : "No attempts"}
                    </span>
                  </div>
                </div>

                <div className="mastery-bar-area">
                  <div className="mastery-pct-label">{rec.attempts ? `${pct}% estimated` : "Not yet assessed"}</div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${isMastered ? "mastered-fill" : ""}`}
                      style={{ width: `${rec.attempts ? pct : 0}%` }}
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
  );
  return <section className="scratchpad-container min-w-0 space-y-4">
    {showCambridge ? <>
      <CambridgeProgressPanel dashboard onPractice={onCambridgePractice} />
      <details className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
        <summary className="cursor-pointer py-2 text-base font-bold">Other progress · University STEM readiness (legacy)</summary>
        <p className="mb-3 text-sm text-slate-600">Separate legacy estimates and history. These are not included in Cambridge practice evidence.</p>
        {legacy}
      </details>
    </> : legacy}
  </section>;
}
