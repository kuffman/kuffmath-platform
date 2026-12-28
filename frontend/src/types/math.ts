export type FeedbackType = "correct" | "misconception" | "incorrect" | "syntax_error" | "indeterminate" | "undefined";

export type PreUniModuleId =
  | "all"
  | "module_1_indices_surds"
  | "module_2_functions_algebra"
  | "module_3_coordinate_geometry"
  | "module_4_trigonometry"
  | "module_5_vectors_matrices"
  | "module_6_complex_binomial"
  | "module_7_differential_calculus"
  | "module_8_integral_calculus"
  | "uni_linalg_matrices"
  | "uni_multivar_calc"
  | "uni_ode_systems"
  | "uni_fourier_pde"
  | "uni_complex_analysis"
  | "igcse_1_number"
  | "igcse_2_algebra"
  | "igcse_3_geometry"
  | "igcse_4_trig_vectors"
  | "igcse_5_prob_stats"
  | "alevel_p1_pure"
  | "alevel_p3_pure"
  | "alevel_m1_mechanics"
  | "alevel_s1_stats"
  | "alevel_s2_stats";

export interface VerifyStepRequest {
  domain?: "real" | "complex";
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

export type MarkSchemeCode = "M1" | "M2" | "A1" | "A2" | "B1" | "B2";

export interface MarkSchemeStep {
  step_index: number;
  mark_code: MarkSchemeCode;
  marks: number;
  criterion: string;
  working_latex: string;
}

export interface VerifyStepsRequest {
  working_steps: string[];
  final_latex: string;
  target_latex: string;
  mark_scheme: MarkSchemeStep[];
  domain?: "real" | "complex";
  topic_tag?: string;
  require_constant_of_integration?: boolean;
}

export interface StepAwardResult {
  step_index: number;
  mark_code: MarkSchemeCode | string;
  marks_possible: number;
  marks_awarded: number;
  awarded: boolean;
  matched_latex?: string | null;
  reason: string;
}

export interface VerifyStepsResponse {
  earned_marks: number;
  total_marks: number;
  score_ratio: number;
  final_verification: VerifyStepResponse;
  step_results: StepAwardResult[];
  summary_message: string;
}

export type PracticeDifficulty = "foundation" | "standard" | "exam" | "challenge";

export interface PracticeOptions {
  topicId?: string;
  difficulty?: PracticeDifficulty;
  seed?: number;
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
  totalMarks?: number;
  markScheme?: MarkSchemeStep[];
  syllabusTopicId?: string;
  practiceDifficulty?: PracticeDifficulty;
  answerUnit?: string;
  hintText?: string;
}

export interface DerivationLine {
  stepNumber: number;
  latex: string;
  note: string;
}

export interface EigenItem {
  value_latex: string;
  multiplicity: number;
  is_real: boolean;
  value_float: number | null;
  eigenvector_float: number[] | null;
}

export interface MatrixAnalyzeResponse {
  size: number;
  matrix_latex: string;
  determinant_latex: string;
  determinant_float: number;
  trace_latex: string;
  rank: number;
  is_invertible: boolean;
  inverse_latex: string | null;
  rref_latex: string;
  charpoly_latex: string;
  eigenvalues: EigenItem[];
}

export type MultivarSurfaceId = "paraboloid" | "saddle" | "gaussian" | "wave";

export interface MultivarAnalyzeResponse {
  surface_id: MultivarSurfaceId;
  f_latex: string;
  fx_latex: string;
  fy_latex: string;
  z0_latex: string;
  z0_float: number;
  grad_x_latex: string;
  grad_y_latex: string;
  grad_x_float: number;
  grad_y_float: number;
  grad_norm_float: number;
  tangent_plane_latex: string;
  hessian_latex: string;
  hessian_det_float: number;
  curvature_label: string;
}

export type OdePresetId = "exponential" | "logistic" | "circle" | "isocline";
export type VectorFieldId = "vortex" | "source" | "saddle_field" | "spiral";

export interface OdeAnalyzeResponse {
  ode_id: OdePresetId;
  ode_latex: string;
  slope_at_ic: number | null;
  general_solution_latex: string;
  particular_solution_latex: string;
  field_id: VectorFieldId;
  field_latex: string;
  divergence_latex: string;
  divergence_at_pt: number;
  curl_latex: string;
  curl_at_pt: number;
  field_classification: string;
}


export type FourierWaveformId =
  | "square"
  | "sawtooth"
  | "triangle"
  | "rectified_sine"
  | "parabolic";

export type PdePresetId =
  | "heat_plucked"
  | "heat_step"
  | "wave_plucked"
  | "wave_standing";

export interface HarmonicItem {
  n: number;
  an: number;
  bn: number;
  amplitude: number;
}

export interface FourierSeriesResult {
  waveform_id: FourierWaveformId;
  title: string;
  piecewise_latex: string;
  a0_latex: string;
  an_formula_latex: string;
  bn_formula_latex: string;
  series_latex: string;
  harmonics: HarmonicItem[];
  x_grid: number[];
  target_y: number[];
  approx_y: number[];
  parseval_exact: number;
  parseval_partial: number;
  parseval_ratio_pct: number;
  max_overshoot: number;
}

export interface PdeModalItem {
  n: number;
  initial_coeff: number;
  current_coeff: number;
  temporal_factor: number;
}

export interface PdeSolutionResult {
  pde_id: PdePresetId;
  pde_title: string;
  pde_latex: string;
  bc_ic_latex: string;
  modal_solution_latex: string;
  x_grid: number[];
  u_initial: number[];
  u_current: number[];
  modal_weights: PdeModalItem[];
  modal_energy: number;
}

export interface FourierPdeResponse {
  fourier: FourierSeriesResult;
  pde: PdeSolutionResult;
}


export type ConformalMapId =
  | "quadratic"
  | "exponential"
  | "mobius_cayley"
  | "joukowsky"
  | "inversion"
  | "non_holomorphic";

export type ContourPresetId =
  | "simple_poles_unit"
  | "double_pole"
  | "trig_singularity"
  | "rational_pair";

export interface ComplexAnalyzeRequest {
  map_id: ConformalMapId;
  x0: number;
  y0: number;
  grid_radius: number;
  contour_id: ContourPresetId;
  contour_x: number;
  contour_y: number;
  contour_r: number;
}

export interface GridCurve {
  family: "horizontal" | "vertical";
  level: number;
  z_points: number[][];
  w_points: number[][];
}

export interface ConformalResult {
  map_id: ConformalMapId;
  title: string;
  f_latex: string;
  u_latex: string;
  v_latex: string;
  ux_latex: string;
  uy_latex: string;
  vx_latex: string;
  vy_latex: string;
  is_holomorphic: boolean;
  cr_verdict: string;
  derivative_latex: string;
  z0: number[];
  point_status: "regular" | "critical" | "singular" | "non_holomorphic" | "numeric_limit";
  plot_clipped: boolean;
  w0: number[] | null;
  f_prime_val: number[] | null;
  magnification: number | null;
  rotation_deg: number | null;
  curves: GridCurve[];
}

export interface PoleInfo {
  label: string;
  x: number;
  y: number;
  order: number;
  residue_latex: string;
  residue_re: number;
  residue_im: number;
  position: "inside" | "outside" | "on_contour" | "near_contour";
  inside_contour: boolean | null;
}

export interface ContourResult {
  contour_id: ContourPresetId;
  title: string;
  integrand_latex: string;
  contour_x: number;
  contour_y: number;
  contour_r: number;
  poles: PoleInfo[];
  integral_status: "defined" | "undefined" | "indeterminate";
  integral_latex: string | null;
  integral_re: number | null;
  integral_im: number | null;
  enclosed_count: number;
}

export interface ComplexAnalyzeResponse {
  conformal: ConformalResult;
  contour: ContourResult;
}

export type MechanicsScenarioId = "inclined_plane" | "pulley_system" | "projectile_2d";
export type PulleyModeId = "table_hanging" | "atwood_vertical";
export type MotionStateId =
  | "accelerating_up"
  | "accelerating_down"
  | "equilibrium"
  | "liftoff"
  | "descending_m2"
  | "ascending_m2";

export interface MechanicsAnalyzeRequest {
  scenario_id: MechanicsScenarioId;
  mass_kg?: number;
  incline_deg?: number;
  mu?: number;
  pull_force_n?: number;
  pull_angle_deg?: number;
  pulley_mode?: PulleyModeId;
  mass1_kg?: number;
  mass2_kg?: number;
  launch_speed?: number;
  launch_angle_deg?: number;
  initial_height?: number;
  eval_time_s?: number;
  gravity?: number;
}

export interface InclinedPlaneResult {
  mass_kg: number;
  incline_deg: number;
  mu: number;
  pull_force_n: number;
  pull_angle_deg: number;
  eval_time_s: number;
  weight_n: number;
  weight_parallel_n: number;
  weight_perp_n: number;
  pull_parallel_n: number;
  pull_perp_n: number;
  normal_reaction_n: number;
  limiting_friction_n: number;
  friction_force_n: number;
  net_force_n: number;
  acceleration_ms2: number;
  velocity_at_t_ms: number;
  displacement_at_t_m: number;
  motion_state: MotionStateId;
  motion_verdict: string;
  perp_equation_latex: string;
  parallel_equation_latex: string;
  friction_equation_latex: string;
  kinematics_latex: string;
}

export interface PulleySystemResult {
  pulley_mode: PulleyModeId;
  mass1_kg: number;
  mass2_kg: number;
  incline_deg: number;
  mu: number;
  eval_time_s: number;
  normal_reaction_n: number;
  limiting_friction_n: number;
  friction_force_n: number;
  acceleration_ms2: number;
  tension_n: number;
  pulley_force_n: number;
  velocity_at_t_ms: number;
  displacement_at_t_m: number;
  motion_state: MotionStateId;
  motion_verdict: string;
  eq_m1_latex: string;
  eq_m2_latex: string;
  system_solution_latex: string;
  pulley_force_latex: string;
}

export interface ProjectileResult {
  launch_speed: number;
  launch_angle_deg: number;
  initial_height: number;
  eval_time_s: number;
  clamped_time_s: number;
  ux_ms: number;
  uy_ms: number;
  time_of_flight_s: number;
  range_m: number;
  max_height_m: number;
  time_to_peak_s: number;
  x_at_t_m: number;
  y_at_t_m: number;
  vx_at_t_ms: number;
  vy_at_t_ms: number;
  speed_at_t_ms: number;
  velocity_angle_deg: number;
  trajectory_latex: string;
  parametric_latex: string;
  key_metrics_latex: string;
  trajectory_points: number[][];
}

export interface MechanicsAnalyzeResponse {
  scenario_id: MechanicsScenarioId;
  g_ms2: number;
  inclined_plane: InclinedPlaneResult | null;
  pulley_system: PulleySystemResult | null;
  projectile_2d: ProjectileResult | null;
}

export type SolveOperationId =
  | "solve"
  | "differentiate"
  | "integrate"
  | "limit"
  | "simplify"
  | "factor"
  | "expand"
  | "ode"
  | "bisection"
  | "iterate"
  | "trapezium";

export interface CustomSolveRequest {
  expression_latex: string;
  operation: SolveOperationId;
  variable?: string;
  domain?: "real" | "complex";
  lower_bound_latex?: string | null;
  upper_bound_latex?: string | null;
  limit_point_latex?: string | null;
  limit_direction?: "+-" | "+" | "-";
  derivative_order?: number;
  numerical_steps?: number;
}

export interface DerivationStepItem {
  step_number: number;
  rule_label: string;
  explanation: string;
  expression_latex: string;
}

export interface CustomSolveResponse {
  status: "solved" | "syntax_error" | "unsolvable";
  operation: SolveOperationId;
  input_latex: string;
  parsed_latex: string | null;
  result_latex: string | null;
  exact_solutions_latex: string[];
  numeric_approximations: string[];
  steps: DerivationStepItem[];
  message: string;
}
