import type { PreUniModuleId, VerifyStepResponse, VerifyStepsResponse } from "@/types/math";

export type ConcreteModuleId = Exclude<PreUniModuleId, "all">;

export interface ModuleMeta {
  id: ConcreteModuleId;
  shortTitle: string;
  fullTitle: string;
  feedsUniversityTrack: "Linear Algebra" | "Advanced Calculus" | "Both Tracks";
}

export const MODULE_METADATA: ModuleMeta[] = [
  {
    id: "module_1_indices_surds",
    shortTitle: "Module 1",
    fullTitle: "Indices, Surds & Logarithms",
    feedsUniversityTrack: "Both Tracks",
  },
  {
    id: "module_2_functions_algebra",
    shortTitle: "Module 2",
    fullTitle: "Algebraic Functions & Polynomials",
    feedsUniversityTrack: "Both Tracks",
  },
  {
    id: "module_3_coordinate_geometry",
    shortTitle: "Module 3",
    fullTitle: "Coordinate Geometry & Conics",
    feedsUniversityTrack: "Advanced Calculus",
  },
  {
    id: "module_4_trigonometry",
    shortTitle: "Module 4",
    fullTitle: "Trigonometry & Circular Functions",
    feedsUniversityTrack: "Advanced Calculus",
  },
  {
    id: "module_5_vectors_matrices",
    shortTitle: "Module 5",
    fullTitle: "2D/3D Vectors & Matrices",
    feedsUniversityTrack: "Linear Algebra",
  },
  {
    id: "module_6_complex_binomial",
    shortTitle: "Module 6",
    fullTitle: "Complex Numbers & Binomial Series",
    feedsUniversityTrack: "Linear Algebra",
  },
  {
    id: "module_7_differential_calculus",
    shortTitle: "Module 7",
    fullTitle: "Differential Calculus",
    feedsUniversityTrack: "Advanced Calculus",
  },
  {
    id: "module_8_integral_calculus",
    shortTitle: "Module 8",
    fullTitle: "Integral Calculus & Basic ODEs",
    feedsUniversityTrack: "Advanced Calculus",
  },
  {
    id: "igcse_1_number",
    shortTitle: "IGCSE 1",
    fullTitle: "IGCSE (0580): Number & Proportion",
    feedsUniversityTrack: "Both Tracks",
  },
  {
    id: "igcse_2_algebra",
    shortTitle: "IGCSE 2",
    fullTitle: "IGCSE (0580): Algebra & Graphs",
    feedsUniversityTrack: "Both Tracks",
  },
  {
    id: "igcse_3_geometry",
    shortTitle: "IGCSE 3",
    fullTitle: "IGCSE (0580): Coordinate Geometry & Mensuration",
    feedsUniversityTrack: "Both Tracks",
  },
  {
    id: "igcse_4_trig_vectors",
    shortTitle: "IGCSE 4",
    fullTitle: "IGCSE (0580): Trigonometry & 2D Vectors",
    feedsUniversityTrack: "Linear Algebra",
  },
  {
    id: "igcse_5_prob_stats",
    shortTitle: "IGCSE 5",
    fullTitle: "IGCSE (0580): Probability & Statistics",
    feedsUniversityTrack: "Both Tracks",
  },
  {
    id: "alevel_p1_pure",
    shortTitle: "9709 P1",
    fullTitle: "A Level (9709): Pure Mathematics 1",
    feedsUniversityTrack: "Advanced Calculus",
  },
  {
    id: "alevel_p3_pure",
    shortTitle: "9709 P3",
    fullTitle: "A Level (9709): Pure Mathematics 2 & 3",
    feedsUniversityTrack: "Advanced Calculus",
  },
  {
    id: "alevel_m1_mechanics",
    shortTitle: "9709 M1",
    fullTitle: "A Level (9709): Mechanics (Paper 4)",
    feedsUniversityTrack: "Advanced Calculus",
  },
  {
    id: "alevel_s1_stats",
    shortTitle: "9709 S1",
    fullTitle: "A Level (9709): Statistics 1 (Paper 5)",
    feedsUniversityTrack: "Both Tracks",
  },
  {
    id: "alevel_s2_stats",
    shortTitle: "9709 S2",
    fullTitle: "A Level (9709): Statistics 2 (Paper 6)",
    feedsUniversityTrack: "Both Tracks",
  },
];

export interface ModuleMasteryRecord {
  pKnown: number;
  attempts: number;
  correctCount: number;
  lastPracticedIso: string | null;
}

export type BKTState = Record<ConcreteModuleId, ModuleMasteryRecord>;

const STORAGE_KEY = "kuffmath_bkt_mastery_v1";

// Standard Bayesian Knowledge Tracing hyperparameters
const P_INIT = 0.25;
const P_TRANSIT = 0.16;
const P_SLIP = 0.10;
const P_GUESS = 0.18;

function createDefaultState(): BKTState {
  const state = {} as BKTState;
  for (const mod of MODULE_METADATA) {
    state[mod.id] = {
      pKnown: P_INIT,
      attempts: 0,
      correctCount: 0,
      lastPracticedIso: null,
    };
  }
  return state;
}

export function loadBktState(): BKTState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<BKTState>;
    const defaults = createDefaultState();
    for (const mod of MODULE_METADATA) {
      if (parsed[mod.id]) {
        defaults[mod.id] = { ...defaults[mod.id], ...parsed[mod.id] };
      }
    }
    return defaults;
  } catch {
    return createDefaultState();
  }
}

export function saveBktState(state: BKTState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function isGraded(result: VerifyStepResponse): boolean {
  return (result.feedback_type === "correct" && result.is_equivalent === true) ||
    (["incorrect", "misconception"].includes(result.feedback_type) && result.is_equivalent === false);
}

export function recordVerification(moduleId: PreUniModuleId, result: VerifyStepResponse) {
  if (isGraded(result) && MODULE_METADATA.some((m) => m.id === moduleId)) {
    recordAttemptBkt(moduleId, result.is_equivalent);
  }
}

export function recordPartialVerification(
  moduleId: PreUniModuleId,
  result: VerifyStepsResponse
): void {
  const hasPartialOrGraded =
    result.earned_marks > 0 || isGraded(result.final_verification);
  if (hasPartialOrGraded && MODULE_METADATA.some((m) => m.id === moduleId)) {
    recordPartialAttemptBkt(moduleId, result.score_ratio);
  }
}

export function recordPartialAttemptBkt(
  moduleId: PreUniModuleId,
  rawRatio: number
): BKTState {
  const state = loadBktState();
  if (moduleId === "all") return state;

  const ratio = Math.min(1, Math.max(0, Number.isFinite(rawRatio) ? rawRatio : 0));
  const current = state[moduleId];
  const prior = current.pKnown;

  // Compute continuous Bayesian posterior interpolated between incorrect and correct observations
  const numCorrect = prior * (1 - P_SLIP);
  const denCorrect = numCorrect + (1 - prior) * P_GUESS;
  const postCorrect = denCorrect > 0 ? numCorrect / denCorrect : prior;

  const numIncorrect = prior * P_SLIP;
  const denIncorrect = numIncorrect + (1 - prior) * (1 - P_GUESS);
  const postIncorrect = denIncorrect > 0 ? numIncorrect / denIncorrect : prior;

  const posterior = postIncorrect + ratio * (postCorrect - postIncorrect);

  // Learning transition P(L_{n+1})
  const updatedPKnown = Math.min(0.99, Math.max(0.05, posterior + (1 - posterior) * P_TRANSIT));

  state[moduleId] = {
    pKnown: updatedPKnown,
    attempts: current.attempts + 1,
    correctCount: Number((current.correctCount + ratio).toFixed(2)),
    lastPracticedIso: new Date().toISOString(),
  };

  saveBktState(state);
  return state;
}

export function recordAttemptBkt(moduleId: PreUniModuleId, isCorrect: boolean): BKTState {
  return recordPartialAttemptBkt(moduleId, isCorrect ? 1 : 0);
}

export function resetBktState(): BKTState {
  const fresh = createDefaultState();
  saveBktState(fresh);
  return fresh;
}

export function computeUniversityReadiness(state: BKTState): {
  linearAlgebraPct: number;
  advancedCalculusPct: number;
  overallPct: number;
} {
  const laModules: ConcreteModuleId[] = [
    "module_1_indices_surds",
    "module_2_functions_algebra",
    "module_5_vectors_matrices",
    "module_6_complex_binomial",
  ];

  const calcModules: ConcreteModuleId[] = [
    "module_2_functions_algebra",
    "module_3_coordinate_geometry",
    "module_4_trigonometry",
    "module_7_differential_calculus",
    "module_8_integral_calculus",
  ];

  const avg = (ids: ConcreteModuleId[]) =>
    Math.round((ids.reduce((acc, id) => acc + state[id].pKnown, 0) / ids.length) * 100);

  const allIds = MODULE_METADATA.map((m) => m.id);
  return {
    linearAlgebraPct: avg(laModules),
    advancedCalculusPct: avg(calcModules),
    overallPct: avg(allIds),
  };
}
