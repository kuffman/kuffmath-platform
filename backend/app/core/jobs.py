"""Operations are internal constants. Neither module nor callable comes from a request."""
JOBS = {
    "verify": ("verify", "VerifyStepRequest", "_evaluate_step_sync"),
    "verify_steps": ("verify", "VerifyStepsRequest", "_evaluate_steps_sync"),
    "generate": ("generate", "GenerateProblemRequest", "_generate_problem"),
    "exam": ("generate", "GenerateExamRequest", "_generate_exam_paper"),
    "matrix": ("linalg", "MatrixAnalyzeRequest", "_analyze_matrix"),
    "surface": ("multivar", "MultivarAnalyzeRequest", "_analyze_multivar_surface"),
    "ode": ("ode", "OdeAnalyzeRequest", "_analyze_ode_and_field"),
    "fourier": ("fourier", "FourierPdeRequest", "_analyze_fourier_and_pde"),
    "complex": ("complex_analysis", "ComplexAnalyzeRequest", "_analyze_complex"),
    "mechanics": ("mechanics", "MechanicsAnalyzeRequest", "_analyze_mechanics"),
    "solve": ("solve", "CustomSolveRequest", "_solve_custom_expression"),
}
MAX_REQUEST = 8192
MAX_RESULT = 256 * 1024
