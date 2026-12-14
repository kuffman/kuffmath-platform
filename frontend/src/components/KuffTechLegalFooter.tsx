import React, { useState } from "react";

type LegalTab = "ownership" | "terms" | "privacy" | null;

export const KuffTechSuiteBadge: React.FC = () => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "6px" }}>
    <span
      style={{
        fontSize: "0.72rem",
        fontWeight: 700,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        padding: "3px 9px",
        borderRadius: "999px",
        background: "#0f172a",
        color: "#f8fafc",
      }}
    >
      KuffTech Suites
    </span>
    <span style={{ fontSize: "0.78rem", color: "#475569", fontWeight: 500 }}>
      Official STEM Software Ecosystem • Owned by Opoku Kuffour
    </span>
  </div>
);

export const KuffTechLegalFooter: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LegalTab>(null);

  return (
    <>
      <footer
        style={{
          marginTop: "3rem",
          padding: "1.25rem 0 2rem",
          borderTop: "1px solid #e2e8f0",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          fontSize: "0.82rem",
          color: "#475569",
        }}
      >
        <div>
          <strong style={{ color: "#0f172a" }}>KuffMath Platform</strong> — Part of{" "}
          <strong style={{ color: "#0f172a" }}>KuffTech Suites</strong>. © 2026 Opoku Kuffour. All rights reserved.
        </div>
        <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setActiveTab("ownership")}
            style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", padding: 0, fontWeight: 600 }}
          >
            Ownership &amp; IP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("terms")}
            style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", padding: 0, fontWeight: 600 }}
          >
            Terms of Use
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("privacy")}
            style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", padding: 0, fontWeight: 600 }}
          >
            Privacy Policy
          </button>
        </div>
            <p className="mt-2 text-xs text-slate-500">
        Proprietary Software &bull; Copyright &copy; 2026 Opoku Kuffour (KuffTech). All Rights Reserved.
        Licensing &amp; inquiries:{" "}
        <a href="mailto:opokuffour@gmail.com" className="underline hover:text-slate-700">
          opokuffour@gmail.com
        </a>
      </p>
</footer>

      {activeTab && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveTab(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1000,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: "14px",
              maxWidth: "620px",
              width: "100%",
              padding: "24px",
              boxShadow: "0 20px 45px rgba(15, 23, 42, 0.25)",
              color: "#1e293b",
              lineHeight: 1.6,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div>
                <div style={{ fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.08em", color: "#2563eb", textTransform: "uppercase" }}>
                  KuffTech Suites Legal &amp; Governance
                </div>
                <h3 style={{ margin: "2px 0 0", fontSize: "1.15rem", color: "#0f172a" }}>
                  {activeTab === "ownership" && "Ownership & Intellectual Property Notice"}
                  {activeTab === "terms" && "Terms of Use"}
                  {activeTab === "privacy" && "Privacy Policy"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab(null)}
                style={{
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  borderRadius: "8px",
                  padding: "4px 10px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Close
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
              {(["ownership", "terms", "privacy"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    background: activeTab === tab ? "#0f172a" : "#f8fafc",
                    color: activeTab === tab ? "#ffffff" : "#334155",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {tab === "ownership" ? "Ownership & IP" : tab === "terms" ? "Terms of Use" : "Privacy Policy"}
                </button>
              ))}
            </div>

            {activeTab === "ownership" && (
              <div style={{ fontSize: "0.9rem" }}>
                <p>
                  <strong>KuffMath Platform</strong> is an official software application within the{" "}
                  <strong>KuffTech Suites</strong> family of scientific, geophysical, and educational software products.
                </p>
                <p>
                  <strong>Authorship &amp; Copyright:</strong> © 2026 <strong>Opoku Kuffour</strong>. All rights, title,
                  and intellectual property interests—including the interactive 2D/3D visual laboratories, symbolic step
                  verification workflows, Bayesian Knowledge Tracing (BKT) readiness engine, curriculum generators, and
                  user interface design—are the sole property of Opoku Kuffour and KuffTech Suites.
                </p>
                <p>
                  Unauthorized copying, commercial redistribution, rebranding, or derivative deployment without written
                  authorization from Opoku Kuffour is prohibited.
                </p>
              </div>
            )}

            {activeTab === "terms" && (
              <div style={{ fontSize: "0.9rem" }}>
                <p>
                  <strong>1. Permitted Educational &amp; Research Use:</strong> KuffMath is provided for personal learning,
                  classroom instruction, exam preparation, and academic mathematical exploration.
                </p>
                <p>
                  <strong>2. Symbolic Verification Disclaimer:</strong> While KuffMath uses a SymPy computer algebra
                  engine for step-by-step verification and numerical diagnostics, users remain responsible for
                  independently validating critical engineering, scientific, or graded coursework calculations.
                </p>
                <p>
                  <strong>3. Service Availability:</strong> KuffTech Suites reserves the right to update modules,
                  symbolic rules, and computational endpoints to maintain accuracy and system security.
                </p>
              </div>
            )}

            {activeTab === "privacy" && (
              <div style={{ fontSize: "0.9rem" }}>
                <p>
                  <strong>1. Local-First Mastery &amp; Progress Data:</strong> Your Bayesian Knowledge Tracing (BKT)
                  readiness scores, practice history, and workspace preferences are stored locally on your device via
                  browser storage and are never sold or shared with third-party advertisers.
                </p>
                <p>
                  <strong>2. Ephemeral Symbolic Computation:</strong> Mathematical expressions submitted to the KuffTech
                  SymPy CAS service are evaluated solely to return symbolic equivalence feedback and are not linked to
                  personal identity profiles.
                </p>
                <p>
                  <strong>3. Offline &amp; Data Control:</strong> You may clear all locally cached mastery data at any
                  time through your browser site settings or the Readiness reset controls.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
