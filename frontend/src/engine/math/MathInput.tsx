import { useEffect, useRef } from "react";
import "mathlive";
import type { MathfieldElement } from "mathlive";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "math-field": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

interface MathInputProps {
  value: string;
  onChange: (latex: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
}

const QUICK_PALETTE: Array<{ label: string; latex: string }> = [
  { label: "a/b", latex: "\\frac{#@}{#?}" },
  { label: "x²", latex: "#@^2" },
  { label: "√", latex: "\sqrt{#@}" },
  { label: "sin", latex: "\sin(#@)" },
  { label: "cos", latex: "\cos(#@)" },
  { label: "π", latex: "\pi" },
  { label: "+ C", latex: "+ C" },
];

export function MathInput({ value, onChange, onSubmit, placeholder }: MathInputProps) {
  const mfRef = useRef<MathfieldElement | null>(null);

  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;

    const handleInput = () => {
      onChange(mf.getValue("latex"));
    };

    const handleKeyDown = (evt: KeyboardEvent) => {
      if (evt.key === "Enter" && !evt.shiftKey && onSubmit) {
        evt.preventDefault();
        onSubmit();
      }
    };

    mf.addEventListener("input", handleInput);
    mf.addEventListener("keydown", handleKeyDown);

    return () => {
      mf.removeEventListener("input", handleInput);
      mf.removeEventListener("keydown", handleKeyDown);
    };
  }, [onChange, onSubmit]);

  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;
    if (mf.getValue("latex") !== value) {
      mf.setValue(value, { silenceNotifications: true });
    }
  }, [value]);

  const insertSnippet = (snippet: string) => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.focus();
    mf.executeCommand(["insert", snippet]);
    onChange(mf.getValue("latex"));
  };

  return (
    <div className="math-input-wrapper">
      <div className="math-palette" role="toolbar" aria-label="Math symbol shortcuts">
        {QUICK_PALETTE.map((item) => (
          <button
            key={item.label}
            type="button"
            className="palette-btn"
            onClick={() => insertSnippet(item.latex)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <math-field
        ref={(el: HTMLElement | null) => {
          mfRef.current = el as MathfieldElement | null;
        }}
        className="kuffmath-field"
        aria-label={placeholder || "Mathematical expression input"}
      />
    </div>
  );
}
