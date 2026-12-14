import React, { useState } from "react";
import { Award, ChevronDown, ChevronRight } from "lucide-react";
import type { MarkSchemeStep } from "../types/math";
import { MathDisplay } from "@/engine/math/MathDisplay";

interface MarkSchemeDrawerProps {
  steps?: MarkSchemeStep[];
  totalMarks?: number;
  defaultOpen?: boolean;
}

export const MarkSchemeDrawer: React.FC<MarkSchemeDrawerProps> = ({
  steps = [],
  totalMarks,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState<boolean>(defaultOpen);
  const computedTotal =
    totalMarks ?? steps.reduce((sum, step) => sum + (Number.isFinite(step.marks) ? step.marks : 0), 0);

  if (!steps.length && computedTotal <= 0) {
    return null;
  }

  return (
    <section aria-label="Cambridge Examiner Mark Scheme" className="kmt-mark-scheme">
      <button
        type="button"
        className="kmt-ms-toggle"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span className="kmt-ms-title">
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          <Award size={15} />
          <span>Worked Mark Scheme (M1 / A1 / B1)</span>
        </span>
        <span className="kmt-ms-total">
          [{computedTotal} {computedTotal === 1 ? "mark" : "marks"}]
        </span>
      </button>

      {open && (
        <ol className="kmt-ms-list">
          {steps.map((step) => (
            <li key={`${step.step_index}-${step.mark_code}`} className="kmt-ms-step">
              <div className="kmt-ms-step-head">
                <span className="kmt-ms-step-num">Step {step.step_index}</span>
                <span className="kmt-ms-code">
                  {step.mark_code} &bull; {step.marks}m
                </span>
              </div>
              <p className="kmt-ms-criterion">{step.criterion}</p>
              {step.working_latex && (
                <div className="kmt-ms-working">
                  <MathDisplay latex={step.working_latex} />
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};
