import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "katex/dist/katex.min.css";
import "mafs/core.css";
import App from "./App";

if (import.meta.env.VITE_KMT_DISABLE_PWA !== "true") {
  registerSW({ immediate: true });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
