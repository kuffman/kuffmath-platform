import type { PreUniModuleId } from "@/types/math";
export type PaperId = "1" | "3" | "4" | "5";
export interface CurriculumPaper { id: PaperId; title: string; module: PreUniModuleId; marks: number; minutes: number; weight: number; questions: string; }
export interface CurriculumTopic { id: string; title: string; page: number; objectives: string[]; note: string; example: string; steps: string[]; pitfall: string; contentStatus: "starter"; }
export const CURRICULUM_SOURCE = { schemaVersion: 1, subject: "9709", years: [2026, 2027], edition: 5, published: "2026-11", url: "https://www.cambridgeinternational.org/Images/697427-2026-2027-syllabus.pdf" } as const;
export const PAPERS: CurriculumPaper[] = [
  {
    "id": "1",
    "title": "Pure Mathematics 1",
    "module": "alevel_p1_pure",
    "marks": 75,
    "minutes": 110,
    "weight": 30,
    "questions": "10–12"
  },
  {
    "id": "3",
    "title": "Pure Mathematics 3",
    "module": "alevel_p3_pure",
    "marks": 75,
    "minutes": 110,
    "weight": 30,
    "questions": "9–11"
  },
  {
    "id": "4",
    "title": "Mechanics",
    "module": "alevel_m1_mechanics",
    "marks": 50,
    "minutes": 75,
    "weight": 20,
    "questions": "6–8"
  },
  {
    "id": "5",
    "title": "Probability & Statistics 1",
    "module": "alevel_s1_stats",
    "marks": 50,
    "minutes": 75,
    "weight": 20,
    "questions": "6–8"
  }
];
export const TOPICS: CurriculumTopic[] = [
  {
    "id": "1.1",
    "title": "Quadratics",
    "page": 19,
    "objectives": [
      "Complete the square and interpret the vertex",
      "Classify roots using the discriminant",
      "Solve quadratic equations and inequalities",
      "Solve simultaneous linear and quadratic equations",
      "Recognise equations reducible to quadratics"
    ],
    "note": "A quadratic graph has a turning point. Completing the square exposes its location; the discriminant counts real roots.",
    "example": "Solve x² − 6x + 5 ≤ 0.",
    "steps": [
      "Factor: (x − 1)(x − 5) ≤ 0.",
      "The upward-opening parabola lies on or below the axis between its roots.",
      "Answer: 1 ≤ x ≤ 5."
    ],
    "pitfall": "Do not automatically choose the region outside the roots.",
    "contentStatus": "starter"
  },
  {
    "id": "1.2",
    "title": "Functions",
    "page": 19,
    "objectives": [
      "Interpret domain, range, injectivity, inverse and composition",
      "Determine ranges and compose compatible functions",
      "Test one-to-one behaviour and calculate inverses",
      "Relate inverse graphs by reflection in y = x",
      "Apply translations, stretches and reflections"
    ],
    "note": "A function assigns exactly one output to each permitted input. An inverse reverses a one-to-one mapping.",
    "example": "Find the inverse of f(x) = 3x − 4 for real x.",
    "steps": [
      "Write y = 3x − 4.",
      "Rearrange: x = (y + 4)/3.",
      "Hence f⁻¹(x) = (x + 4)/3."
    ],
    "pitfall": "An inverse is not the reciprocal of the function.",
    "contentStatus": "starter"
  },
  {
    "id": "1.3",
    "title": "Coordinate geometry",
    "page": 20,
    "objectives": [
      "Construct equations of lines",
      "Use line forms, distances, midpoints and gradients",
      "Identify circles from standard or expanded equations",
      "Solve line and circle problems using geometry and algebra",
      "Connect intersections with equation solutions"
    ],
    "note": "Algebraic equations describe geometric objects. Intersections satisfy both equations.",
    "example": "Find the tangent to x² + y² = 25 at (3,4).",
    "steps": [
      "Radius gradient = 4/3.",
      "Tangent gradient = −3/4.",
      "Equation: 3x + 4y = 25."
    ],
    "pitfall": "The tangent is perpendicular to the radius, not generally to the x-axis.",
    "contentStatus": "starter"
  },
  {
    "id": "1.4",
    "title": "Circular measure",
    "page": 20,
    "objectives": [
      "Convert degrees and radians",
      "Apply arc length and sector area, including related geometry"
    ],
    "note": "Radians measure angle as arc length divided by radius. The sector formulas use radians.",
    "example": "A sector has radius 6 cm and angle π/3. Find arc length and area.",
    "steps": [
      "Arc length = 6π/3 = 2π cm.",
      "Area = ½ × 36 × π/3 = 6π cm²."
    ],
    "pitfall": "Convert degrees to radians before applying these formulas.",
    "contentStatus": "starter"
  },
  {
    "id": "1.5",
    "title": "Trigonometry",
    "page": 21,
    "objectives": [
      "Sketch and interpret sine, cosine and tangent graphs",
      "Use exact trigonometric values and related angles",
      "Interpret principal inverse-trigonometric values",
      "Apply basic identities",
      "Find all solutions in a specified interval"
    ],
    "note": "Trigonometric functions are periodic; a principal inverse value is only a starting point for solving an equation.",
    "example": "Solve sin x = 1/2 for 0° ≤ x ≤ 360°.",
    "steps": [
      "Reference angle = 30°.",
      "Sine is positive in quadrants I and II.",
      "Solutions: 30° and 150°."
    ],
    "pitfall": "Check the complete interval, not just the calculator answer.",
    "contentStatus": "starter"
  },
  {
    "id": "1.6",
    "title": "Series",
    "page": 21,
    "objectives": [
      "Expand positive-integer binomials",
      "Recognise arithmetic and geometric progressions",
      "Use term and finite-sum formulas",
      "Test geometric convergence and compute infinite sums"
    ],
    "note": "Arithmetic sequences have constant difference; geometric sequences have constant ratio.",
    "example": "Find the sum to infinity of 12 + 6 + 3 + … .",
    "steps": [
      "a = 12, r = 1/2.",
      "Since |r| < 1, the series converges.",
      "Sum = 12/(1 − 1/2) = 24."
    ],
    "pitfall": "An infinite geometric sum formula requires |r| < 1.",
    "contentStatus": "starter"
  },
  {
    "id": "1.7",
    "title": "Differentiation",
    "page": 22,
    "objectives": [
      "Interpret tangent gradient as a limit and use derivative notation",
      "Differentiate rational powers and composites",
      "Apply derivatives to tangents, normals, monotonicity and related rates",
      "Find and classify stationary points and sketch curves"
    ],
    "note": "The derivative gives the instantaneous rate of change; the second derivative can distinguish maxima and minima.",
    "example": "Find the stationary point of y = x² − 8x + 10.",
    "steps": [
      "dy/dx = 2x − 8.",
      "Set equal to zero: x = 4; y = −6.",
      "d²y/dx² = 2 > 0, so (4, −6) is a minimum."
    ],
    "pitfall": "A zero first derivative alone does not prove a minimum.",
    "contentStatus": "starter"
  },
  {
    "id": "1.8",
    "title": "Integration",
    "page": 22,
    "objectives": [
      "Reverse differentiation for linear expressions raised to rational powers other than −1",
      "Find integration constants using conditions",
      "Evaluate definite integrals including simple convergent improper cases",
      "Calculate bounded areas and volumes of revolution"
    ],
    "note": "Integration accumulates signed quantities. Areas must be non-negative and improper endpoints require limits.",
    "example": "Find the area between y = 4 − x² and the x-axis.",
    "steps": [
      "Intersections are x = −2 and 2.",
      "Integrate 4 − x² from −2 to 2.",
      "[4x − x³/3] from −2 to 2 = 32/3."
    ],
    "pitfall": "Do not confuse signed integral with geometric area.",
    "contentStatus": "starter"
  },
  {
    "id": "3.1",
    "title": "Algebra",
    "page": 26,
    "objectives": [
      "Solve modulus equations and inequalities",
      "Perform polynomial division",
      "Use factor and remainder theorems",
      "Decompose rational expressions into permitted partial fractions",
      "Expand rational-power binomials and determine validity intervals"
    ],
    "note": "Polynomial division, factorisation and partial fractions simplify expressions while preserving restrictions.",
    "example": "Decompose 5/((x+1)(x+2)).",
    "steps": [
      "Set 5 = A(x+2) + B(x+1).",
      "At x = −1, A = 5; at x = −2, B = −5.",
      "Answer: 5/(x+1) − 5/(x+2), x ≠ −1,−2."
    ],
    "pitfall": "Never drop excluded denominator zeros.",
    "contentStatus": "starter"
  },
  {
    "id": "3.2",
    "title": "Logarithmic and exponential functions",
    "page": 27,
    "objectives": [
      "Use logarithm laws and their connection with powers",
      "Understand exponential and natural logarithm graphs and inverses",
      "Solve exponential equations and inequalities",
      "Linearise power and exponential models"
    ],
    "note": "Logarithms turn multiplication into addition and powers into products, provided their real arguments are positive.",
    "example": "Solve 5e^(2x) = 20.",
    "steps": [
      "Divide by 5: e^(2x) = 4.",
      "Take natural logarithms: 2x = ln 4.",
      "x = ln 2."
    ],
    "pitfall": "ln(a+b) is not ln a + ln b.",
    "contentStatus": "starter"
  },
  {
    "id": "3.3",
    "title": "Trigonometry",
    "page": 27,
    "objectives": [
      "Understand reciprocal trigonometric functions and their graphs",
      "Select identities including addition, double-angle and reciprocal identities",
      "Rewrite linear combinations of sine and cosine using amplitude and phase"
    ],
    "note": "Identities allow an expression to be rewritten without changing its value on its domain.",
    "example": "Write 3 sin x + 4 cos x as R sin(x + α), with α acute.",
    "steps": [
      "Expand: R cos α sin x + R sin α cos x.",
      "R cos α = 3 and R sin α = 4; R = 5.",
      "α = arctan(4/3), approximately 53.1°."
    ],
    "pitfall": "Match the coefficients to the correct sine and cosine terms.",
    "contentStatus": "starter"
  },
  {
    "id": "3.4",
    "title": "Differentiation",
    "page": 28,
    "objectives": [
      "Differentiate exponential, logarithmic, trigonometric and inverse tangent functions and composites",
      "Apply product and quotient rules",
      "Differentiate parametrically and implicitly, including tangents and normals"
    ],
    "note": "Products and quotients require rules that account for both varying factors.",
    "example": "Differentiate y = x² ln x, x > 0.",
    "steps": [
      "Use product rule with u = x² and v = ln x.",
      "dy/dx = 2x ln x + x²/x.",
      "Answer: 2x ln x + x."
    ],
    "pitfall": "The derivative of a product is not the product of derivatives.",
    "contentStatus": "starter"
  },
  {
    "id": "3.5",
    "title": "Integration",
    "page": 28,
    "objectives": [
      "Integrate exponential, reciprocal linear, trigonometric and inverse-tangent forms",
      "Use trigonometric identities in integration",
      "Integrate rational functions using partial fractions",
      "Recognise logarithmic derivative patterns",
      "Apply integration by parts",
      "Use specified substitutions in definite and indefinite integrals"
    ],
    "note": "Choose a technique based on structure: composition, rational fractions, or a product.",
    "example": "Find ∫ x eˣ dx.",
    "steps": [
      "Choose u = x and dv = eˣ dx.",
      "Integration by parts gives xeˣ − ∫eˣ dx.",
      "Answer: (x − 1)eˣ + C."
    ],
    "pitfall": "Include the constant of integration for indefinite integrals.",
    "contentStatus": "starter"
  },
  {
    "id": "3.6",
    "title": "Numerical solution of equations",
    "page": 29,
    "objectives": [
      "Locate roots approximately using graphs or sign changes",
      "Interpret sequences approaching a root",
      "Relate iteration to rearrangement and use it to the requested accuracy"
    ],
    "note": "Iteration repeatedly applies a rearrangement of an equation; not every rearrangement converges.",
    "example": "Use xₙ₊₁ = √(2+xₙ), starting at x₀ = 1. Find x₁ and x₂.",
    "steps": [
      "x₁ = √3 ≈ 1.73205.",
      "x₂ = √(2+√3) ≈ 1.93185.",
      "The positive fixed point satisfies x² = 2+x, giving x = 2."
    ],
    "pitfall": "A sign change guarantees a root only under appropriate continuity assumptions.",
    "contentStatus": "starter"
  },
  {
    "id": "3.7",
    "title": "Vectors",
    "page": 29,
    "objectives": [
      "Use standard 2D and 3D vector notation",
      "Add, subtract and scale vectors geometrically",
      "Calculate magnitudes and unit, position and displacement vectors",
      "Construct vector equations of lines",
      "Classify lines and calculate intersections",
      "Use scalar products for angles and perpendicular projections"
    ],
    "note": "A vector specifies direction and magnitude; the scalar product measures directional alignment.",
    "example": "Find the angle between (1,2,0) and (2,−1,0).",
    "steps": [
      "Dot product = 2 − 2 = 0.",
      "Both vectors have nonzero magnitude.",
      "Angle = 90°."
    ],
    "pitfall": "Skew lines are not simply nonparallel lines; they also do not intersect.",
    "contentStatus": "starter"
  },
  {
    "id": "3.8",
    "title": "Differential equations",
    "page": 30,
    "objectives": [
      "Translate rate statements into equations",
      "Separate variables and integrate first-order equations",
      "Use initial conditions for particular solutions",
      "Interpret model solutions"
    ],
    "note": "A differential equation relates a quantity to its rate of change. Separation is valid on intervals where the divided factors are nonzero.",
    "example": "Solve dy/dx = 2y given y(0) = 3.",
    "steps": [
      "For nonzero y, dy/y = 2 dx.",
      "Integrate: ln|y| = 2x + C.",
      "Initial condition gives y = 3e^(2x)."
    ],
    "pitfall": "Check equilibrium solutions if dividing by a variable expression.",
    "contentStatus": "starter"
  },
  {
    "id": "3.9",
    "title": "Complex numbers",
    "page": 30,
    "objectives": [
      "Interpret Cartesian parts, modulus, argument and conjugate",
      "Perform Cartesian arithmetic",
      "Use conjugate pairs for real-coefficient polynomial roots",
      "Represent numbers on Argand diagrams",
      "Multiply and divide in polar form",
      "Find both square roots",
      "Interpret arithmetic and conjugation geometrically",
      "Sketch loci from complex equations and inequalities"
    ],
    "note": "Complex numbers extend real numbers with i² = −1. Polar form makes multiplication and division geometrically transparent.",
    "example": "Find the square roots of 3 + 4i.",
    "steps": [
      "Let z = a+bi: a²−b² = 3 and 2ab = 4.",
      "Also a²+b² = 5, so a² = 4 and b² = 1.",
      "Roots: 2+i and −2−i."
    ],
    "pitfall": "Square roots occur as a pair with opposite signs.",
    "contentStatus": "starter"
  },
  {
    "id": "4.1",
    "title": "Forces and equilibrium",
    "page": 31,
    "objectives": [
      "Identify forces with diagrams",
      "Resolve forces and calculate resultants",
      "Apply equilibrium in independent directions",
      "Distinguish normal and frictional contact forces",
      "Use and interpret smooth-contact models",
      "Apply limiting friction and static friction bounds",
      "Apply Newton’s third law"
    ],
    "note": "Equilibrium requires zero resultant force. Static friction adjusts up to its limiting value.",
    "example": "A 5 kg block rests on a horizontal surface. μ = 0.3, g = 10. Find limiting friction.",
    "steps": [
      "Vertical equilibrium: R = 5 × 10 = 50 N.",
      "Limiting friction = μR.",
      "Answer: 15 N."
    ],
    "pitfall": "Actual static friction need not equal its limiting value.",
    "contentStatus": "starter"
  },
  {
    "id": "4.2",
    "title": "Kinematics of motion in a straight line",
    "page": 32,
    "objectives": [
      "Distinguish scalar distance and speed from signed displacement, velocity and acceleration",
      "Interpret displacement–time and velocity–time graphs",
      "Relate motion quantities using calculus",
      "Apply constant-acceleration formulas in one dimension"
    ],
    "note": "Velocity is the time derivative of displacement; acceleration is the derivative of velocity.",
    "example": "A particle starts at 3 m/s and accelerates at 2 m/s² for 4 s. Find displacement.",
    "steps": [
      "Use s = ut + ½at² because acceleration is constant.",
      "s = 3×4 + ½×2×16.",
      "Answer: 28 m."
    ],
    "pitfall": "Choose a consistent positive direction and retain signs.",
    "contentStatus": "starter"
  },
  {
    "id": "4.3",
    "title": "Momentum",
    "page": 32,
    "objectives": [
      "Calculate signed linear momentum",
      "Apply conservation of momentum to direct impacts including coalescence"
    ],
    "note": "Momentum is conserved in an isolated system along the impact direction.",
    "example": "A 2 kg trolley at 6 m/s joins a stationary 4 kg trolley. Find common speed.",
    "steps": [
      "Initial momentum = 12 kg m/s.",
      "Final momentum = (2+4)v.",
      "v = 2 m/s."
    ],
    "pitfall": "Kinetic energy is not necessarily conserved when objects stick together.",
    "contentStatus": "starter"
  },
  {
    "id": "4.4",
    "title": "Newton’s laws of motion",
    "page": 33,
    "objectives": [
      "Apply Newton’s laws to constant-mass particles under constant forces",
      "Relate weight to mass",
      "Model vertical and inclined-plane motion",
      "Solve connected-particle problems with ideal ropes or rods"
    ],
    "note": "The resultant force equals mass times acceleration. Connected objects need separate free-body equations.",
    "example": "A 4 kg block is pulled horizontally by 18 N against friction of 6 N. Find acceleration.",
    "steps": [
      "Resultant force = 18−6 = 12 N.",
      "Apply F = ma.",
      "a = 12/4 = 3 m/s²."
    ],
    "pitfall": "Use resultant force, not simply the applied force.",
    "contentStatus": "starter"
  },
  {
    "id": "4.5",
    "title": "Energy, work and power",
    "page": 33,
    "objectives": [
      "Calculate work by constant forces at an angle",
      "Use kinetic and gravitational potential energies",
      "Apply work–energy and energy conservation",
      "Calculate average and instantaneous power",
      "Solve force, speed and acceleration problems involving resistance"
    ],
    "note": "Work transfers energy; power measures the rate of transfer. Mechanical energy is conserved only where appropriate.",
    "example": "A 20 N force acts at 60° to a 5 m displacement. Find work.",
    "steps": [
      "Use W = Fd cos θ.",
      "W = 20×5×cos 60°.",
      "Answer: 50 J."
    ],
    "pitfall": "Only the component parallel to displacement contributes to work.",
    "contentStatus": "starter"
  },
  {
    "id": "5.1",
    "title": "Representation of data",
    "page": 34,
    "objectives": [
      "Choose appropriate data displays and discuss their limitations",
      "Draw and interpret stem-and-leaf, box plots, histograms and cumulative frequency graphs",
      "Compare location and spread",
      "Estimate percentiles and proportions from cumulative frequency",
      "Calculate mean and standard deviation from raw, grouped or coded totals"
    ],
    "note": "Mean measures centre; standard deviation measures spread in original units. For unequal histogram bins, area represents frequency.",
    "example": "Find the mean and standard deviation of 2, 4, 6.",
    "steps": [
      "Mean = 12/3 = 4.",
      "Variance = (4+16+36)/3 − 4² = 8/3.",
      "Standard deviation = √(8/3) ≈ 1.63."
    ],
    "pitfall": "Use the square root of variance and the syllabus data denominator n.",
    "contentStatus": "starter"
  },
  {
    "id": "5.2",
    "title": "Permutations and combinations",
    "page": 34,
    "objectives": [
      "Distinguish ordered arrangements from unordered selections",
      "Count linear arrangements with repetitions or restrictions"
    ],
    "note": "Permutations distinguish order; combinations do not. Repeated identical items require adjustment.",
    "example": "How many distinct arrangements of the letters in LEVEL?",
    "steps": [
      "There are five letters, with L repeated twice and E twice.",
      "Divide 5! by 2!2!.",
      "Answer: 30."
    ],
    "pitfall": "Do not count identical-letter swaps as different arrangements.",
    "contentStatus": "starter"
  },
  {
    "id": "5.3",
    "title": "Probability",
    "page": 35,
    "objectives": [
      "Count equiprobable outcomes or use combinatorial methods",
      "Apply addition and multiplication in suitable cases",
      "Distinguish mutually exclusive and independent events",
      "Calculate conditional probabilities"
    ],
    "note": "Probability measures chance. Conditional probability changes the reference sample space.",
    "example": "A bag contains 3 red and 2 blue balls. Draw twice without replacement. Find P(two red).",
    "steps": [
      "P(first red) = 3/5.",
      "P(second red | first red) = 2/4.",
      "Multiply: 3/10."
    ],
    "pitfall": "Without replacement, the second probability changes.",
    "contentStatus": "starter"
  },
  {
    "id": "5.4",
    "title": "Discrete random variables",
    "page": 35,
    "objectives": [
      "Construct probability distributions and calculate expectation and variance",
      "Recognise and use binomial and geometric models",
      "Use binomial mean and variance and geometric mean"
    ],
    "note": "A discrete distribution assigns probabilities to possible values; binomial trials require fixed n, independent trials and constant success probability.",
    "example": "X ~ B(4, 0.25). Find P(X=2).",
    "steps": [
      "Choose two successful trials: 4C2 = 6.",
      "Multiply by 0.25² × 0.75².",
      "Answer: 27/128 ≈ 0.211."
    ],
    "pitfall": "Include the combination factor for exactly r successes.",
    "contentStatus": "starter"
  },
  {
    "id": "5.5",
    "title": "The normal distribution",
    "page": 36,
    "objectives": [
      "Interpret normal models and use normal tables",
      "Standardise and solve direct and inverse probability problems",
      "Use the normal approximation to the binomial when np > 5 and nq > 5, with continuity correction"
    ],
    "note": "Standardisation converts a normal variable to mean zero and variance one. Discrete-to-continuous approximations require half-unit boundary adjustments.",
    "example": "X ~ N(70, 10²). Find P(X ≤ 80).",
    "steps": [
      "Standardise: z = (80−70)/10 = 1.",
      "Use the standard normal cumulative probability at 1.",
      "Answer: approximately 0.8413."
    ],
    "pitfall": "Divide by standard deviation, not variance.",
    "contentStatus": "starter"
  }
];
export function topicsForPaper(id: PaperId): CurriculumTopic[] { return TOPICS.filter(t => t.id.startsWith(id + ".")); }
