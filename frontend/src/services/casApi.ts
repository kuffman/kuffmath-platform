import type {
  MatrixAnalyzeResponse,
  MultivarAnalyzeResponse,
  MultivarSurfaceId,
  OdeAnalyzeResponse,
  OdePresetId,
  PracticeProblem,
  PreUniModuleId,
  VectorFieldId,
  VerifyStepRequest,
  VerifyStepResponse,
  FourierPdeResponse,
  FourierWaveformId,
  PdePresetId,
  ComplexAnalyzeRequest,
  ComplexAnalyzeResponse,
} from "@/types/math";

const SERVER_ORIGIN = (import.meta.env.VITE_CAS_SERVER_URL ?? "").replace(/\/$/, "");
const PRIMARY_CAS_URL = (
  import.meta.env.VITE_CAS_PRIMARY_URL ||
  import.meta.env.VITE_CAS_API_URL ||
  "https://kufftech-m1-server.taila1966f.ts.net"
).replace(/\/$/, "");

const FALLBACK_CAS_URL = (
  import.meta.env.VITE_CAS_FALLBACK_URL ||
  "https://kuffmath-cas-fallback-963749705203.europe-west1.run.app"
).replace(/\/$/, "");

export type CasNodeSource = "local-m1" | "cloud-fallback" | "offline";
export let currentCasNode: CasNodeSource = "offline";
type CasNodeListener = (node: CasNodeSource) => void;
const casNodeListeners = new Set<CasNodeListener>();

function updateCasNode(next: CasNodeSource): void {
  if (currentCasNode !== next) {
    currentCasNode = next;
    casNodeListeners.forEach((listener) => listener(next));
  }
}

export function getCasNode(): CasNodeSource {
  return currentCasNode;
}

export function subscribeCasNode(listener: CasNodeListener): () => void {
  casNodeListeners.add(listener);
  return () => {
    casNodeListeners.delete(listener);
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit | undefined,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function resolveCasUrl(baseOrigin: string, path: string): string {
  const cleanOrigin = baseOrigin.replace(/\/api\/v1$/, "").replace(/\/$/, "");
  if (path === "/health" || path.startsWith("/api/v1")) {
    return `${cleanOrigin}${path}`;
  }
  return `${cleanOrigin}/api/v1${path}`;
}

async function casFetch(path: string, init?: RequestInit): Promise<Response> {
  try {
    const primaryRes = await fetchWithTimeout(
      resolveCasUrl(PRIMARY_CAS_URL, path),
      init,
      3000
    );
    const contentType = primaryRes.headers.get("content-type") || "";
    if ((primaryRes.ok || primaryRes.status < 500) && !contentType.includes("text/html")) {
      updateCasNode("local-m1");
      return primaryRes;
    }
  } catch {
    // Primary M1 server offline, timed out, or Tailscale inactive
  }

  if (FALLBACK_CAS_URL) {
    try {
      const fallbackRes = await fetchWithTimeout(
        resolveCasUrl(FALLBACK_CAS_URL, path),
        init,
        15000
      );
      const contentType = fallbackRes.headers.get("content-type") || "";
      const valid = fallbackRes.ok && !contentType.includes("text/html");
      updateCasNode(valid ? "cloud-fallback" : "offline");
      return fallbackRes;
    } catch {
      // Cloud Run fallback also unreachable
    }
  }

  updateCasNode("offline");
  throw new Error("Both primary M1 CAS server and Cloud Run fallback are unreachable.");
}

interface RawGeneratedProblem {
  problem_id: string;
  module_id: PreUniModuleId;
  module_label: string;
  title: string;
  prompt_text: string;
  prompt_latex: string;
  initial_work_latex: string;
  target_latex: string;
  topic_tag: string;
  require_constant_of_integration: boolean;
  hint_latex: string;
}

function mapRawProblem(raw: RawGeneratedProblem): PracticeProblem {
  return {
    id: raw.problem_id,
    moduleId: raw.module_id,
    moduleLabel: raw.module_label,
    title: raw.title,
    promptText: raw.prompt_text,
    promptLatex: raw.prompt_latex,
    initialWorkLatex: raw.initial_work_latex,
    targetLatex: raw.target_latex,
    topicTag: raw.topic_tag,
    requireConstantOfIntegration: raw.require_constant_of_integration,
    hintLatex: raw.hint_latex,
  };
}

export async function verifyMathStep(payload: VerifyStepRequest): Promise<VerifyStepResponse> {
  const response = await casFetch(`/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ detail: "Symbolic verification failed." }));
    throw new Error(errorBody.detail || `Server error (${response.status})`);
  }

  return response.json() as Promise<VerifyStepResponse>;
}

export async function generatePracticeProblem(
  moduleId: PreUniModuleId = "all"
): Promise<PracticeProblem> {
  const response = await casFetch(`/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ module_id: moduleId, difficulty: "standard" }),
  });

  if (!response.ok) {
    throw new Error(`Problem generation failed (${response.status})`);
  }

  const raw = (await response.json()) as RawGeneratedProblem;
  return mapRawProblem(raw);
}

export async function generateExamPaper(
  modules: string[]
): Promise<PracticeProblem[]> {
  const response = await casFetch(`/generate/exam`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modules }),
  });

  if (!response.ok) {
    throw new Error(`Exam paper generation failed (${response.status})`);
  }

  const rawList = (await response.json()) as RawGeneratedProblem[];
  return rawList.map(mapRawProblem);
}

export async function analyzeMatrix3x3(rows: number[][]): Promise<MatrixAnalyzeResponse> {
  const response = await casFetch(`/linalg/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows }),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ detail: "Matrix analysis failed." }));
    throw new Error(errorBody.detail || `Matrix analysis failed (${response.status})`);
  }

  return response.json() as Promise<MatrixAnalyzeResponse>;
}

export async function analyzeMultivarSurface(
  surfaceId: MultivarSurfaceId,
  x0: number,
  y0: number
): Promise<MultivarAnalyzeResponse> {
  const response = await casFetch(`/multivar/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ surface_id: surfaceId, x0, y0 }),
  });

  if (!response.ok) {
    throw new Error(`Multivariable surface analysis failed (${response.status})`);
  }

  return response.json() as Promise<MultivarAnalyzeResponse>;
}

export async function analyzeOdeAndField(
  odeId: OdePresetId,
  x0: number,
  y0: number,
  fieldId: VectorFieldId
): Promise<OdeAnalyzeResponse> {
  const response = await casFetch(`/ode/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ode_id: odeId, x0, y0, field_id: fieldId }),
  });

  if (!response.ok) {
    throw new Error(`ODE & Vector Field analysis failed (${response.status})`);
  }

  return response.json() as Promise<OdeAnalyzeResponse>;
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const res = await casFetch("/health", { method: "GET" });
    const contentType = res.headers.get("content-type") || "";
    return res.ok && !contentType.includes("text/html");
  } catch {
    updateCasNode("offline");
    return false;
  }
}


export async function analyzeFourierAndPde(
  waveformId: FourierWaveformId,
  nTerms: number,
  pdeId: PdePresetId,
  diffusivityOrSpeed: number,
  tVal: number
): Promise<FourierPdeResponse> {
  const response = await casFetch(`/fourier/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      waveform_id: waveformId,
      n_terms: nTerms,
      pde_id: pdeId,
      diffusivity_or_speed: diffusivityOrSpeed,
      t_val: tVal,
    }),
  });

  if (!response.ok) {
    throw new Error(`Fourier & PDE analysis failed (${response.status})`);
  }

  return response.json() as Promise<FourierPdeResponse>;
}


export async function analyzeComplex(
  payload: ComplexAnalyzeRequest
): Promise<ComplexAnalyzeResponse> {
  const response = await casFetch(`/complex/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Complex analysis evaluation failed (${response.status})`);
  }

  return response.json() as Promise<ComplexAnalyzeResponse>;
}
