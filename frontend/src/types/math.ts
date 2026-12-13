export type FeedbackType = "correct" | "misconception" | "incorrect" | "syntax_error";

export type PreUniModuleId =
  | "all"
  | "module_1_indices_surds"
  | "module_2_functions_algebra"
  | "module_3_coordinate_geometry"
  | "module_4_trigonometry"
  | "module_5_vectors_matrices"
  | "module_6_complex_binomial"
  | "module_7_differential_calculus"
  | "module_8_integral_calculus";

export interface VerifyStepRequest {
  student_latex: string;
  target_latex: string;
  previous_step_latex?: string;
  topic_tag?: string;
  require_constant_of_integration?: boolean;
  check_mode?: "final" | "intermediate";
}

export interface VerifyStepResponse {
  is_equivalent: boolean;
  feedback_type: FeedbackType;
  message: string;
  normalized_student_latex?: string | null;
  normalized_target_latex?: string | null;
  misconception_code?: string | null;
  counterexample_latex?: string | null;
}

export interface PracticeProblem {
  id: string;
  moduleId: PreUniModuleId;
  moduleLabel: string;
  title: string;
  promptText: string;
  promptLatex: string;
  initialWorkLatex: string;
  targetLatex: string;
  topicTag: string;
  requireConstantOfIntegration?: boolean;
  hintLatex: string;
}

export interface DerivationLine {
  stepNumber: number;
  latex: string;
  note: string;
}
