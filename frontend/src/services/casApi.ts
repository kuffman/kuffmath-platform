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
const API_BASE = `${SERVER_ORIGIN}/api/v1`;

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
  const response = await fetch(`${API_BASE}/verify`, {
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
  const response = await fetch(`${API_BASE}/generate`, {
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
  const response = await fetch(`${API_BASE}/generate/exam`, {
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
  const response = await fetch(`${API_BASE}/linalg/analyze`, {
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
  const response = await fetch(`${API_BASE}/multivar/analyze`, {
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
  const response = await fetch(`${API_BASE}/ode/analyze`, {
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
    const res = await fetch(`${SERVER_ORIGIN}/health`);
    return res.ok;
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
  const response = await fetch(`${API_BASE}/fourier/analyze`, {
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
  const response = await fetch(`${API_BASE}/complex/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Complex analysis evaluation failed (${response.status})`);
  }

  return response.json() as Promise<ComplexAnalyzeResponse>;
}
