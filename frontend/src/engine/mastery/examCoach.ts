// Topic-level coaching prompts: no answers, marks, storage, or network access.
export type CoachPlan = readonly [string, string, string];
const plans: Record<string, CoachPlan> = {
  "1.1": [
    "Identify whether the task asks for roots, a vertex, or a discriminant condition.",
    "Put the quadratic into a suitable standard form; choose factorisation, completing the square or the quadratic formula.",
    "Substitute roots or check the discriminant condition, including equality cases."
  ],
  "1.2": [
    "Identify the function, its domain and the requested transformation.",
    "For an inverse, write y=f(x), solve for x and check one-to-one restrictions; for a composite, apply the inner function first.",
    "Check domains, range and order of composition."
  ],
  "1.3": [
    "Sketch the points, lines or circle and identify known coordinates.",
    "Choose gradient, distance, midpoint or line equation; use perpendicular gradients only when defined.",
    "Substitute coordinates into the resulting equation and check signs."
  ],
  "1.4": [
    "Check whether the angle is in radians and identify the sector quantities.",
    "Choose the relevant arc-length or sector-area relation and convert units first.",
    "Check dimensions and whether the angle and length are physically sensible."
  ],
  "1.5": [
    "Identify the trigonometric function and the required angle interval.",
    "Use an identity or isolate the trig function; identify all branches in the stated interval.",
    "Check endpoints, angle units and substitute every candidate."
  ],
  "1.6": [
    "Distinguish an arithmetic, geometric or binomial task.",
    "Write the relevant term or sum formula with the correct index; check convergence conditions for an infinite geometric sum.",
    "Check the first term, common difference or ratio and number of terms."
  ],
  "1.7": [
    "Identify what derivative, gradient or stationary-point information is required.",
    "Differentiate term by term and apply the chain rule when a function is nested.",
    "Check inner derivatives, stationary-point classification and requested coordinates."
  ],
  "1.8": [
    "Identify whether an antiderivative, definite integral or geometric area is required.",
    "Integrate using the appropriate rule; evaluate bounds or determine the constant from given information.",
    "Check by differentiation; distinguish signed integral from area and include C when required."
  ],
  "3.1": [
    "Identify the algebraic structure and any excluded values.",
    "Choose division, factorisation, partial fractions or a binomial expansion to suit the expression.",
    "Recombine partial fractions or expand to verify; retain exclusions and validity intervals."
  ],
  "3.2": [
    "Identify exponential or logarithmic terms and their admissible arguments.",
    "Use logarithm laws or take logarithms to isolate an exponent, preserving domains.",
    "Check positive log arguments and substitute candidate solutions."
  ],
  "3.3": [
    "Identify the target identity or equation and angle interval.",
    "Choose compound-angle, double-angle or auxiliary-angle identities as appropriate.",
    "Check quadrant, periodicity, excluded values and original equation."
  ],
  "3.4": [
    "Identify the outer function, inner function and products or quotients.",
    "Select chain, product, quotient or implicit differentiation; keep factors grouped.",
    "Check signs, inner derivatives and domain; substitute a requested point."
  ],
  "3.5": [
    "Inspect the integrand for a derivative factor, product or rational form.",
    "Choose substitution, parts, partial fractions or an appropriate identity.",
    "Differentiate the antiderivative; check bounds, singularities and the integration constant."
  ],
  "3.6": [
    "Identify the function or iteration map and the initial interval or value.",
    "For sign changes establish continuity; for iteration write the recurrence and retain working precision.",
    "Check residuals or a justified bracket; do not equate a finite sequence with proven convergence."
  ],
  "3.7": [
    "Identify points, direction vectors, and whether a line or plane is involved.",
    "Use vector equations, dot products or simultaneous equations appropriate to the requested relation.",
    "Check parameter consistency, perpendicularity or angle conventions."
  ],
  "3.8": [
    "Identify the dependent variable, independent variable and any initial condition.",
    "Separate variables where valid, preserve equilibrium solutions and integrate both sides.",
    "Apply initial conditions, check domain restrictions and differentiate the result."
  ],
  "3.9": [
    "Identify Cartesian, polar or exponential form and the requested complex operation.",
    "Use algebra, conjugation or modulus and argument as appropriate; identify the correct quadrant.",
    "Check real and imaginary parts, principal argument convention and possible branches."
  ],
  "4.1": [
    "Draw a free-body diagram and choose axes.",
    "Resolve each force along the axes; use equilibrium equations with consistent signs.",
    "Check force directions, units and whether contact assumptions are valid."
  ],
  "4.2": [
    "List known displacement, velocity, acceleration and time, including signs.",
    "Use constant-acceleration equations only when applicable; otherwise use the appropriate derivative or integral.",
    "Check units, time admissibility and whether distance or displacement is asked."
  ],
  "4.3": [
    "Choose a positive direction and identify the system before and after impact.",
    "Write signed total momentum or impulse equations with the applicable conservation assumptions.",
    "Check direction, units and that the stated collision assumptions are respected."
  ],
  "4.4": [
    "Draw a free-body diagram for each object and choose positive directions.",
    "Apply resultant force = mass × acceleration; use shared acceleration or tension only when justified.",
    "Check friction direction, normal reaction, signs and physical feasibility."
  ],
  "4.5": [
    "Identify initial and final states and all relevant energy transfers.",
    "Use work-energy or power relations with signs and units consistent with the model.",
    "Check energy losses, positive quantities and whether the assumptions apply."
  ],
  "5.1": [
    "Identify the data type, frequency information and requested statistic.",
    "Use weighted totals for grouped data or frequencies; identify class widths for histograms.",
    "Check frequency totals, units and whether results are estimates."
  ],
  "5.2": [
    "Decide whether order matters and whether repetition is permitted.",
    "Use permutations, combinations or a case split that avoids double counting.",
    "Check restrictions, overcounting and small-case sanity checks."
  ],
  "5.3": [
    "Define events and decide whether the problem involves conditional probability or independence.",
    "Use a tree, table or event algebra; multiply along a path and add disjoint cases.",
    "Check probabilities lie between zero and one and conditioning uses the correct denominator."
  ],
  "5.4": [
    "Identify the possible values of the random variable and its probability model.",
    "Build or use the probability distribution; choose expectation, variance or binomial calculations as needed.",
    "Check probabilities sum to one and variance is nonnegative."
  ],
  "5.5": [
    "Identify the mean, standard deviation and whether a probability or quantile is required.",
    "Standardise with (x − mean)/standard deviation; sketch the relevant tail or interval.",
    "Check tail direction, complement, units and inverse-standardisation."
  ]
};
export const COACH_TOPICS = Object.freeze(Object.keys(plans));
export function coachPlan(topic: string | undefined): CoachPlan | undefined {
  return topic && Object.prototype.hasOwnProperty.call(plans, topic) ? plans[topic] : undefined;
}
export function nextHintLevel(level: number): number {
  return Number.isInteger(level) && level >= 0 && level <= 3 ? Math.min(3, level + 1) : 1;
}
export function coachFeedback(response: {feedback_type: string; is_equivalent: boolean}): string {
  if (response.feedback_type === "correct" && response.is_equivalent === true) return "Answer verified. Compare your written method with the indicative marking guide only when ready, then try a fresh question independently.";
  if ((response.feedback_type === "incorrect" || response.feedback_type === "misconception") && response.is_equivalent === false) return "Review the verifier feedback. Recheck the method, signs, units and required form before retrying. Reveal a hint if needed; the first graded attempt is not replaced by a retry.";
  return "This response is ungraded. Check the mathematical notation or service feedback before retrying. It is not evidence of a wrong answer.";
}
