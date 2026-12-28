import type {
  MatrixAnalyzeResponse,
  MultivarAnalyzeResponse,
  MultivarSurfaceId,
  OdeAnalyzeResponse,
  OdePresetId,
  MarkSchemeStep,
  PracticeProblem,
  PracticeOptions,
  PracticeDifficulty,
  PreUniModuleId,
  VectorFieldId,
  VerifyStepRequest,
  VerifyStepResponse,
  VerifyStepsRequest,
  VerifyStepsResponse,
  FourierPdeResponse,
  FourierWaveformId,
  PdePresetId,
  ComplexAnalyzeRequest,
  ComplexAnalyzeResponse,
} from "@/types/math";

const TOKEN_STORAGE_KEY = "kmt_cas_access_token";

function isDesktopOrigin(): boolean {
  const configured = import.meta.env.VITE_KMT_DESKTOP_ORIGIN;
  return Boolean(
    configured &&
    typeof window !== "undefined" &&
    window.location.origin === configured
  );
}

function isCloudAcademyAuth(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean((window as unknown as Record<string, unknown>).__kstemCloudAuth)
  );
}

export function isLocalAutoAccess(): boolean {
  if (isCloudAcademyAuth()) return true;
  if (isDesktopOrigin()) return true;
  return import.meta.env.DEV &&
    import.meta.env.VITE_KMT_LOCAL_AUTO_ACCESS === "enabled" &&
    typeof window !== "undefined" && window.isSecureContext &&
    ["http://127.0.0.1:5173", "http://localhost:5173"].includes(window.location.origin);
}

function readStoredToken(): string {
  try {
    return typeof window !== "undefined"
      ? window.localStorage.getItem(TOKEN_STORAGE_KEY) || ""
      : "";
  } catch {
    return "";
  }
}

function writeStoredToken(value: string): void {
  try {
    if (typeof window === "undefined") return;
    if (value) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, value);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restrictions
  }
}

let token = readStoredToken();

export function hasStoredToken(): boolean {
  if (isCloudAcademyAuth()) return true;
  return Boolean(token);
}

export function disconnect(): void {
  token = "";
  pending.clear();
  writeStoredToken("");
  updateCasNode("offline");
}
const pending = new Map<string, Promise<Response>>();

export async function connect(value: string) {
  value = value.trim();
  if (!window.isSecureContext || !/^[A-Za-z0-9._~-]{32,256}$/.test(value)) return false;
  const result = await fetch("/api/v1/session", {
    headers: { Authorization: "Bearer " + value }, redirect: "error", credentials: "omit",
    cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!result.ok || (await result.json()).role !== "learner") return false;
  token = value;
  writeStoredToken(value);
  updateCasNode("local-m1");
  return true;
}

export type CasNodeSource = "local-m1" | "offline";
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

async function casFetch(path: string, init?: RequestInit): Promise<Response> {
  const health = path === "/health";
  const cloudAuth = isCloudAcademyAuth();
  const localAutoAccess = isLocalAutoAccess();
  if (!health && !token && !localAutoAccess) throw new Error("Connect to the calculation service first.");
  const requestToken = token;
  const key = JSON.stringify([path, init?.body]);
  let operation = pending.get(key);
  if (!operation) {
    const headers = new Headers(init?.headers);
    if (!health && cloudAuth) {
      const getter = (window as unknown as Record<string, unknown>).__kstemGetIdToken as
        | (() => Promise<string | null>)
        | undefined;
      if (typeof getter === "function") {
        const idToken = await getter().catch(() => null);
        if (idToken) headers.set("Authorization", "Bearer " + idToken);
      }
    } else if (!health && !localAutoAccess) {
      headers.set("Authorization", "Bearer " + token);
    }
    const doFetchWithRetry = async (attempt = 0): Promise<Response> => {
      const response = await fetch(health ? path : "/api/v1" + path, {
        ...init, headers, credentials: isDesktopOrigin() ? "same-origin" : "omit", redirect: "error", cache: "no-store",
        signal: AbortSignal.timeout(health ? 5000 : 20000),
      });
      if (response.status === 503 && !health && attempt < 3) {
        const delayMs = [220, 480, 900][attempt] ?? 900;
        await new Promise((resolve) => window.setTimeout(resolve, delayMs));
        return doFetchWithRetry(attempt + 1);
      }
      return response;
    };
    // One same-origin attempt (with short retry on transient 503 slot contention).
    operation = doFetchWithRetry().then(async response => {
      if (requestToken !== token) throw new Error("Session changed.");
      if (path === "/session" && !localAutoAccess && (response.status === 401 || response.status === 403)) {
        disconnect();
        throw new Error("Session expired.");
      }
      if (!response.headers.get("Content-Type")?.includes("application/json")) {
        updateCasNode("offline");
        throw new Error("Unexpected service response.");
      }
      if (path === "/session" && (!response.ok || (await response.clone().json())?.role !== "learner")) {
        throw new Error("Learner session unavailable.");
      }
      // Deterministic client/solver errors prove the CAS node is reachable; short-circuit without marking offline
      if (response.status === 408 || response.status === 422) {
        updateCasNode("local-m1");
        const error = await response.json().catch(() => ({}));
        const fallbackMsg =
          response.status === 408
            ? "Symbolic evaluation timed out (408)."
            : "Invalid mathematical expression (422).";
        throw new Error(error.detail || fallbackMsg);
      }
      if (!response.ok) {
        if (response.status === 401 || response.status === 403 || (response.status >= 500 && response.status !== 503)) {
          updateCasNode("offline");
        } else {
          updateCasNode("local-m1");
        }
        const error = await response.json().catch(() => ({}));
        throw new Error(error.detail || "Calculation unavailable.");
      }
      updateCasNode("local-m1");
      return response;
    }).catch((err) => {
      if (requestToken === token && (path === "/session" || err instanceof TypeError || (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")))) {
        updateCasNode("offline");
      }
      throw err;
    }).finally(() => { if (pending.get(key) === operation) pending.delete(key); });
    pending.set(key, operation);
  }
  return (await operation).clone();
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
  total_marks?: number;
  mark_scheme?: MarkSchemeStep[];
  syllabus_topic_id?: string | null;
  practice_difficulty?: PracticeDifficulty | null;
  answer_unit?: string;
  hint_text?: string | null;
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
    totalMarks: raw.total_marks ?? (raw.mark_scheme ? raw.mark_scheme.reduce((acc, s) => acc + s.marks, 0) : 3),
    markScheme: raw.mark_scheme ?? [],
    syllabusTopicId: raw.syllabus_topic_id ?? undefined,
    practiceDifficulty: raw.practice_difficulty ?? undefined,
    answerUnit: raw.answer_unit || undefined,
    hintText: raw.hint_text ?? undefined,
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

export async function verifyMathSteps(payload: VerifyStepsRequest): Promise<VerifyStepsResponse> {
  const response = await casFetch(`/verify/steps`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ detail: "Multi-step verification failed." }));
    throw new Error(errorBody.detail || `Server error (${response.status})`);
  }

  return response.json() as Promise<VerifyStepsResponse>;
}

export async function generatePracticeProblem(
  moduleId: PreUniModuleId = "all",
  options: PracticeOptions = {},
): Promise<PracticeProblem> {
  const response = await casFetch(`/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ module_id: moduleId, difficulty: options.difficulty ?? "standard",
      ...(options.topicId ? { topic_id: options.topicId } : {}),
      ...(options.seed !== undefined ? { seed: options.seed } : {}),
    }),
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
  if (!token && !isLocalAutoAccess()) {
    updateCasNode("offline");
    return false;
  }
  try {
    const res = await casFetch("/session", { method: "GET" });
    const contentType = res.headers.get("content-type") || "";
    return res.ok && contentType.includes("application/json");
  } catch {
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


export function canUseCambridgeProgress(): boolean {
  return isLocalAutoAccess() || (hasStoredToken() && getCasNode() === "local-m1");
}

export async function analyzeMechanics(
  payload: import("@/types/math").MechanicsAnalyzeRequest
): Promise<import("@/types/math").MechanicsAnalyzeResponse> {
  const response = await casFetch(`/mechanics/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Mechanics analysis failed (${response.status})`);
  }

  return response.json() as Promise<import("@/types/math").MechanicsAnalyzeResponse>;
}

export async function solveCustomProblem(
  payload: import("@/types/math").CustomSolveRequest
): Promise<import("@/types/math").CustomSolveResponse> {
  const response = await casFetch(`/solve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`CAS solver request failed (${response.status})`);
  }

  return response.json() as Promise<import("@/types/math").CustomSolveResponse>;
}
