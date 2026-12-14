import type { DetailedLesson } from "./pure1";

// Original teaching material mapped to Cambridge 9709 (2026–2027, v5), pp. 26–30.
// Fixed self-check exercises; not automatic grading or mastery.
export const PURE3: Record<string, DetailedLesson> = {
  "3.1": {
    "notes": [
      {
        "title": "Modulus and intervals",
        "text": "The modulus |u| is the distance of u from zero. The graph of |ax+b| consists of two straight rays meeting at x=−b/a when a≠0. For b>0, |x−a|<b describes an open interval; |x−a|>b describes its exterior. For equations of two moduli, equality of squares is equivalent. With only one modulus, ensure the other side is nonnegative before squaring."
      },
      {
        "title": "Polynomial division and theorems",
        "text": "Division gives P=DQ+R, with deg R<deg D. Divide the leading terms, subtract the entire product and repeat. For D=x−r, the remainder is P(r); if it vanishes, D is a factor. For ax+b, substitute −b/a. Division by a quadratic gives a remainder of degree at most one. Paper 3 uses polynomials of degree at most four for division."
      },
      {
        "title": "Partial fractions",
        "text": "Decompose proper rational functions by matching coefficients after multiplying by the denominator. For distinct linear factors use one constant numerator each; for a repeated linear factor include every power up to its multiplicity. Over an irreducible quadratic use a linear numerator. Retain excluded roots of the original denominator; if an apparent quadratic factor splits over the reals, account for that structure. Improper fractions can be reduced by division as background."
      },
      {
        "title": "Rational binomial powers",
        "text": "The expansion (1+u)^n begins 1+nu+n(n−1)u²/2!+n(n−1)(n−2)u³/3!. For a nonterminating series the syllabus uses |u|<1. Extract a constant factor first, then identify u and its validity interval. A finite truncation is an approximation, not an identity. Positive integer powers terminate."
      }
    ],
    "formulas": [
      "|x−a|<b ⇔ a−b<x<a+b (b>0).",
      "P(x)=D(x)Q(x)+R(x), deg R<deg D.",
      "Remainder on division by ax+b: P(−b/a), a≠0.",
      "(1+u)^n=1+nu+n(n−1)u²/2!+n(n−1)(n−2)u³/3!+… for |u|<1.",
      "For repeated linear factors use A/(x−a)+B/(x−a)²; for an irreducible quadratic use (Cx+D)/(x²+k), k>0."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Solve |2x−3|<5.",
        "steps": [
          "−5<2x−3<5.",
          "−2<2x<8.",
          "−1<x<4."
        ]
      },
      {
        "level": "Core",
        "question": "Divide 2x³+3x²−5x+1 by x+2.",
        "steps": [
          "Leading quotient term 2x²; subtract 2x³+4x².",
          "Remaining −x²−5x+1; subtract −x²−2x.",
          "Remaining −3x+1; subtract −3x−6.",
          "Quotient 2x²−x−3; remainder 7. Check P(−2)=7."
        ]
      },
      {
        "level": "Core",
        "question": "Find k if 2x−1 is a factor of 4x³+kx²−3x+1.",
        "steps": [
          "Use P(1/2)=0.",
          "1/2+k/4−3/2+1=k/4.",
          "k=0."
        ]
      },
      {
        "level": "Core",
        "question": "Decompose (3x+5)/[(x+1)(x+2)²].",
        "steps": [
          "Set 3x+5=A(x+2)²+B(x+1)(x+2)+C(x+1).",
          "x=−1 gives A=2; x=−2 gives C=1.",
          "x² coefficient gives B=−2.",
          "Answer 2/(x+1)−2/(x+2)+1/(x+2)², x≠−1,−2."
        ]
      },
      {
        "level": "Challenge",
        "question": "Expand (4−2x)^(−1/2) through x³; give the validity interval.",
        "steps": [
          "Extract 1/2 and use (1−x/2)^(−1/2).",
          "With n=−1/2 the coefficients in u are 1, −1/2, 3/8, −5/16.",
          "Substitute u=−x/2 and multiply by 1/2.",
          "1/2+x/8+3x²/64+5x³/256+…; −2<x<2."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Solve |3x+1|=7.",
        "hint": "Consider both signed equations.",
        "answer": "3x+1=±7, so x=2 or −8/3."
      },
      {
        "level": "Core",
        "question": "Find the remainder when x⁴−1 is divided by x²+1.",
        "hint": "Factor the difference of squares.",
        "answer": "x⁴−1=(x²+1)(x²−1), so remainder 0."
      },
      {
        "level": "Challenge",
        "question": "Decompose (2x²+3x+4)/[(x+1)(x²+1)].",
        "hint": "Use A/(x+1)+(Bx+C)/(x²+1).",
        "answer": "A=3/2, B=1/2, C=5/2; verify by multiplying back. x≠−1."
      }
    ],
    "mistakes": [
      "Do not square a one-sided modulus equation without checking sign restrictions.",
      "Include every repeated-factor power.",
      "Do not use the binomial expansion outside its stated interval."
    ],
    "exam": "Show coefficient comparison or strategic substitutions. State the original domain and the binomial validity interval explicitly.",
    "application": "A rational transfer model in engineering can be split into simpler fractions before integration; the excluded values mark model singularities."
  },
  "3.2": {
    "notes": [
      {
        "title": "Exponential and logarithm inverses",
        "text": "For a>0, a≠1, y=log_a x means a^y=x and requires x>0. The natural logarithm ln x is the inverse of e^x; their graphs reflect in y=x. Exponentials remain positive, approach zero on one side, and have no real zero. e^(kx) grows for k>0 and decays for k<0."
      },
      {
        "title": "Log laws and equations",
        "text": "Products become sums, quotients become differences, and powers become multipliers. Apply these only to positive real arguments. To solve exponential equations isolate the power before taking logs; for inequalities note ln is increasing, while log to a base between zero and one is decreasing. Reject invalid values after solving a logarithmic equation."
      },
      {
        "title": "Linearisation",
        "text": "For y=kx^n, x>0 and k>0, plot ln y against ln x: gradient n and intercept ln k. For y=ka^x, k,a>0, plot ln y against x: gradient ln a and intercept ln k. Distinguish these axes. Recover the original constants by exponentiating the intercept or exponential-model gradient. A straight line is evidence of suitability, not proof of a perfect model."
      }
    ],
    "formulas": [
      "ln(ab)=ln a+ln b, ln(a/b)=ln a−ln b (a,b>0).",
      "ln(a^r)=r ln a for a>0.",
      "e^(ln x)=x (x>0); ln(e^x)=x.",
      "ln y=ln k+n ln x for y=kx^n.",
      "ln y=ln k+x ln a for y=ka^x."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Solve 7e^(3x)=21.",
        "steps": [
          "e^(3x)=3.",
          "3x=ln 3.",
          "x=(ln 3)/3≈0.366."
        ]
      },
      {
        "level": "Core",
        "question": "Solve ln(x−1)+ln(x+2)=ln 10.",
        "steps": [
          "Domain x>1.",
          "(x−1)(x+2)=10 gives x²+x−12=0.",
          "x=3 or −4; reject −4.",
          "x=3."
        ]
      },
      {
        "level": "Core",
        "question": "Solve 2e^(−x)<8.",
        "steps": [
          "e^(−x)<4.",
          "−x<ln 4 since ln increases.",
          "x>−ln 4."
        ]
      },
      {
        "level": "Core",
        "question": "A plot of ln y against ln x has gradient 1.5 and intercept ln 2. Find the model.",
        "steps": [
          "ln y=ln 2+1.5 ln x.",
          "Exponentiate.",
          "y=2x^(3/2), x>0."
        ]
      },
      {
        "level": "Challenge",
        "question": "A model y=ka^t passes through (0,8) and (3,27). Find k and a.",
        "steps": [
          "At t=0, k=8.",
          "27=8a³ so a³=27/8.",
          "a=3/2; model y=8(3/2)^t."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Solve e^(2x−1)=5.",
        "hint": "Take ln of both sides.",
        "answer": "x=(1+ln 5)/2."
      },
      {
        "level": "Core",
        "question": "Solve ln(x)+ln(x−3)=ln 4.",
        "hint": "Domain x>3; combine logs.",
        "answer": "x²−3x−4=0 gives 4,−1; only x=4."
      },
      {
        "level": "Challenge",
        "question": "A plot of ln y against x has gradient −0.2 and intercept 3. Find y when x=5.",
        "hint": "Recover ln y first.",
        "answer": "ln y=3−0.2(5)=2; y=e²≈7.39."
      }
    ],
    "mistakes": [
      "ln(a+b) is not ln a+ln b.",
      "A logarithm argument must be positive.",
      "Reverse an inequality when multiplying or dividing by a negative number."
    ],
    "exam": "Specify the domain before combining logarithms. Label transformed graph axes and recover original parameters exactly before rounding.",
    "application": "Exponential decay models capacitor discharge or radioactive decay. Linearisation helps estimate a decay constant from measured positive values."
  },
  "3.3": {
    "notes": [
      {
        "title": "Six trigonometric functions",
        "text": "sec x=1/cos x, cosec x=1/sin x and cot x=cos x/sin x where defined. Reciprocal graphs have vertical asymptotes at zeros of their denominators. Sine and cosine have period 2π, tangent and cotangent π. secant and cosecant have period 2π. Keep angle units consistent."
      },
      {
        "title": "Identities and expansions",
        "text": "The Pythagorean identity yields 1+tan²x=sec²x and 1+cot²x=cosec²x on their domains. Angle-sum identities combine two angles; setting them equal produces double-angle identities. Choose the version of cos 2x that uses the variable present in the question."
      },
      {
        "title": "Amplitude and phase",
        "text": "For R sin(x+α), expand to R cos α sin x+R sin α cos x. Match coefficients to obtain R=√(a²+b²), with the phase chosen using the signs of both coefficients. The maximum is R and minimum −R over a full period. An analogous cosine form follows by matching coefficients."
      },
      {
        "title": "Solving equations safely",
        "text": "Transform equations into a familiar single trigonometric function or factorised form. Do not divide by a factor that might be zero without considering its zeros separately. After solving for a multiple or shifted angle, convert the original interval to the transformed interval and check all candidates for original domain restrictions."
      }
    ],
    "formulas": [
      "sec²x=1+tan²x; cosec²x=1+cot²x.",
      "sin(A±B)=sin A cos B±cos A sin B.",
      "cos(A±B)=cos A cos B∓sin A sin B.",
      "tan(A±B)=(tan A±tan B)/(1∓tan A tan B), where defined.",
      "sin 2x=2 sin x cos x; cos 2x=cos²x−sin²x=2cos²x−1=1−2sin²x.",
      "tan 2x=2tan x/(1−tan²x), where defined.",
      "R=√(a²+b²) for a sin x+b cos x."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Find sec 60°, cosec 30° and cot 45°.",
        "steps": [
          "cos 60°=1/2; sin 30°=1/2; tan 45°=1.",
          "Reciprocals give 2, 2 and 1."
        ]
      },
      {
        "level": "Core",
        "question": "Find the exact value of cos 75°.",
        "steps": [
          "cos(45°+30°)=cos45°cos30°−sin45°sin30°.",
          "Answer (√6−√2)/4."
        ]
      },
      {
        "level": "Core",
        "question": "Solve 2cos²x+sin x−1=0 for 0°≤x<360°.",
        "steps": [
          "Use cos²x=1−sin²x.",
          "2sin²x−sin x−1=0; (2sin x+1)(sin x−1)=0.",
          "sin x=1 or −1/2.",
          "x=90°,210°,330°."
        ]
      },
      {
        "level": "Core",
        "question": "Write 5sin x−12cos x as R sin(x−α), α acute.",
        "steps": [
          "R cos α=5 and R sin α=12.",
          "R=13, α=arctan(12/5)≈67.4°.",
          "13sin(x−α)."
        ]
      },
      {
        "level": "Challenge",
        "question": "Solve sin 2x=sin x for 0≤x≤2π.",
        "steps": [
          "2sin x cos x−sin x=0.",
          "sin x(2cos x−1)=0.",
          "sin x=0 gives 0,π,2π; cos x=1/2 gives π/3,5π/3.",
          "All five values satisfy the original."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Find sin 15° exactly.",
        "hint": "Use 45°−30°.",
        "answer": "(√6−√2)/4."
      },
      {
        "level": "Core",
        "question": "Solve sec²x=4 for 0°≤x<360°.",
        "hint": "Convert to cos²x=1/4.",
        "answer": "cos x=±1/2, so 60°,120°,240°,300°."
      },
      {
        "level": "Challenge",
        "question": "Find the maximum of 8cos x−6sin x and one angle in 0°≤x<360° where it occurs.",
        "hint": "Express as 10cos(x+α), tan α=3/4.",
        "answer": "Maximum 10 at x=360°−arctan(3/4)≈323.1°."
      }
    ],
    "mistakes": [
      "Reciprocal trig functions are not inverse trig functions.",
      "Check excluded denominator zeros.",
      "Do not lose solutions by dividing by sin x or cos x."
    ],
    "exam": "Show the selected identity, list transformed-angle solutions in the required interval, then convert back. Use radians or degrees as requested.",
    "application": "A sinusoidal vibration with a phase shift can be expressed as a combination of sine and cosine; its amplitude gives peak displacement."
  },
  "3.4": {
    "notes": [
      {
        "title": "Elementary derivatives and chain rule",
        "text": "For x>0, d(ln x)/dx=1/x; d(e^x)/dx=e^x. The standard trig derivative formulas assume radians. The derivative of arctan x is 1/(1+x²). For f(g(x)), multiply the outer derivative at g(x) by g′(x). Keep the original domain. Derivatives of arcsin and arccos are not required for Paper 3."
      },
      {
        "title": "Products and quotients",
        "text": "For uv, differentiate one factor at a time and add. For u/v, subtract u v′ from v u′ and divide by v², where v≠0. Simplify only after using the rule; retaining an unsimplified expression can expose sign errors."
      },
      {
        "title": "Parametric and implicit curves",
        "text": "For x=f(t), y=g(t), dy/dx=(dy/dt)/(dx/dt) where dx/dt≠0. When dx/dt=0, investigate the tangent separately rather than dividing by zero. For implicit equations differentiate every term with respect to x, including y terms using the chain rule, then isolate dy/dx where possible."
      },
      {
        "title": "Tangents and normals",
        "text": "Evaluate the derivative at the point, then use y−y₀=m(x−x₀). For a finite nonzero tangent gradient, the normal gradient is −1/m. A horizontal tangent has a vertical normal; a vertical tangent has a horizontal normal where defined. Verify that the given point is on the curve."
      }
    ],
    "formulas": [
      "d(e^x)/dx=e^x; d(ln x)/dx=1/x (x>0).",
      "d(sin x)/dx=cos x; d(cos x)/dx=−sin x; d(tan x)/dx=sec²x.",
      "d(arctan x)/dx=1/(1+x²).",
      "(uv)′=u′v+uv′; (u/v)′=(vu′−uv′)/v².",
      "dy/dx=(dy/dt)/(dx/dt), dx/dt≠0."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Differentiate y=e^(3x−2)+ln(2x), x>0.",
        "steps": [
          "Chain rule on both terms.",
          "dy/dx=3e^(3x−2)+1/x."
        ]
      },
      {
        "level": "Core",
        "question": "Differentiate y=x²cos x.",
        "steps": [
          "Use u=x², v=cos x.",
          "dy/dx=2x cos x−x²sin x."
        ]
      },
      {
        "level": "Core",
        "question": "Differentiate y=(x+1)/(x−2), x≠2.",
        "steps": [
          "Quotient rule: [(x−2)−(x+1)]/(x−2)².",
          "Answer −3/(x−2)²."
        ]
      },
      {
        "level": "Core",
        "question": "Find the tangent to x²+y²=25 at (3,4).",
        "steps": [
          "2x+2y dy/dx=0.",
          "dy/dx=−x/y=−3/4 at the point.",
          "y−4=−3(x−3)/4; equivalently 3x+4y=25."
        ]
      },
      {
        "level": "Challenge",
        "question": "For x=t²+1, y=t³−t, find the normal at t=2.",
        "steps": [
          "Point (5,6).",
          "dx/dt=2t=4; dy/dt=3t²−1=11.",
          "Tangent gradient 11/4, normal −4/11.",
          "y−6=−4(x−5)/11."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Differentiate arctan(2x).",
        "hint": "Chain rule.",
        "answer": "2/(1+4x²)."
      },
      {
        "level": "Core",
        "question": "Differentiate x ln x for x>0.",
        "hint": "Product rule.",
        "answer": "ln x+1."
      },
      {
        "level": "Challenge",
        "question": "Find dy/dx for x²+xy+y²=7 at (1,2).",
        "hint": "Differentiate xy as a product.",
        "answer": "2x+y+(x+2y)y′=0; y′=−(2x+y)/(x+2y)=−4/5."
      }
    ],
    "mistakes": [
      "Do not omit the inner derivative.",
      "The derivative of a product is not the product of derivatives.",
      "When differentiating y² implicitly include dy/dx."
    ],
    "exam": "Write the rule and substituted derivatives before simplifying. Use the parameter value to compute coordinates and gradients; give the requested tangent or normal equation.",
    "application": "Differentiation determines local sensitivity in engineering models, such as changes in output with respect to an input parameter."
  },
  "3.5": {
    "notes": [
      {
        "title": "Reverse differentiation",
        "text": "Recognise standard antiderivatives and divide by the inner linear coefficient when nonzero. For 1/(ax+b), use (1/a)ln|ax+b| on each connected interval where ax+b≠0. Integrals of 1/(x²+a²) give arctangent for a>0. Indefinite integrals need +C."
      },
      {
        "title": "Identities and rational functions",
        "text": "Use double-angle identities to convert sin²x and cos²x into integrable terms. Decompose rational functions into permitted partial fractions before integrating. Preserve excluded values; a definite integral across a singularity cannot be evaluated by blindly subtracting endpoint antiderivatives. Check one-sided limits for improper integrals."
      },
      {
        "title": "Logarithmic derivative and substitution",
        "text": "When an integrand is k f′(x)/f(x), its integral is k ln|f(x)|+C on intervals where f(x)≠0. For a supplied substitution u=g(x), convert the integrand and differential completely. For definite integrals either transform both limits into u or return to x before evaluating, never mix variables."
      },
      {
        "title": "Integration by parts",
        "text": "The product rule rearranges into ∫u dv=uv−∫v du. Choose u so differentiation simplifies it and choose dv that can be integrated. Repeat when necessary, such as a polynomial times an exponential. Check results by differentiating."
      }
    ],
    "formulas": [
      "∫e^(ax+b)dx=e^(ax+b)/a+C (a≠0).",
      "∫dx/(ax+b)=ln|ax+b|/a+C (a≠0).",
      "∫sin(ax+b)dx=−cos(ax+b)/a+C; ∫cos(ax+b)dx=sin(ax+b)/a+C (a≠0).",
      "∫sec²(ax+b)dx=tan(ax+b)/a+C (a≠0).",
      "∫dx/(x²+a²)=(1/a)arctan(x/a)+C (a>0).",
      "∫f′(x)/f(x)dx=ln|f(x)|+C, f(x)≠0.",
      "∫u dv=uv−∫v du.",
      "sin²x=(1−cos2x)/2; cos²x=(1+cos2x)/2."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Integrate 4/(2x−1)+3e^(3x).",
        "steps": [
          "Integrate each term separately.",
          "2ln|2x−1|+e^(3x)+C, x≠1/2."
        ]
      },
      {
        "level": "Core",
        "question": "Find ∫ from 0 to π/2 of cos²x dx.",
        "steps": [
          "Use cos²x=(1+cos2x)/2.",
          "Antiderivative x/2+sin2x/4.",
          "Evaluate to obtain π/4."
        ]
      },
      {
        "level": "Core",
        "question": "Integrate 3/[(x+1)(x+4)].",
        "steps": [
          "Decompose as 1/(x+1)−1/(x+4).",
          "Integrate to ln|x+1|−ln|x+4|+C.",
          "Valid on intervals excluding −1,−4."
        ]
      },
      {
        "level": "Core",
        "question": "Integrate x e^(2x).",
        "steps": [
          "Take u=x, dv=e^(2x)dx; v=e^(2x)/2.",
          "xe^(2x)/2−∫e^(2x)/2 dx.",
          "Answer e^(2x)(2x−1)/4+C."
        ]
      },
      {
        "level": "Challenge",
        "question": "Evaluate ∫ from 0 to 1 of x/(1+x²)² dx using u=1+x².",
        "steps": [
          "du=2x dx; limits 1 and 2.",
          "Integral = 1/2 ∫ from 1 to 2 of u^(−2) du.",
          "=1/2[−1/u] from 1 to 2=1/4."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Integrate 1/(x²+9).",
        "hint": "Use a=3.",
        "answer": "(1/3)arctan(x/3)+C."
      },
      {
        "level": "Core",
        "question": "Integrate 6x/(x²+4).",
        "hint": "Match the derivative of the denominator.",
        "answer": "3ln(x²+4)+C."
      },
      {
        "level": "Challenge",
        "question": "Find ∫ from 1 to e of ln x dx.",
        "hint": "Use parts with u=ln x, dv=dx.",
        "answer": "[x ln x−x] from 1 to e=1."
      }
    ],
    "mistakes": [
      "Keep +C for indefinite integrals.",
      "Do not omit absolute values for real logarithmic antiderivatives.",
      "Transform both definite limits when changing variables.",
      "Check singularities before applying endpoint evaluation."
    ],
    "exam": "Identify the integration technique, write the substitution or choices of u and v, then show boundary evaluation. Differentiate the result as a private check.",
    "application": "Integration converts instantaneous rates into accumulated quantities, such as total energy delivered by a varying power input."
  },
  "3.6": {
    "notes": [
      {
        "title": "Bracketing roots",
        "text": "For a continuous function f, opposite signs at a and b imply at least one root between them. A graph helps locate possible roots; a sign-change test can miss roots where the graph touches the axis. A discontinuity can invalidate the argument. Repeated interval refinement establishes accuracy by checking that the bracket lies within the required rounding interval."
      },
      {
        "title": "Fixed-point iteration",
        "text": "Rearrange f(x)=0 into x=F(x). Starting from x₀, calculate x₁=F(x₀), x₂=F(x₁) and so on, retaining calculator precision. A convergent sequence with a continuous F at the limit gives a fixed point; some rearrangements oscillate or diverge. Formal convergence criteria are not required."
      },
      {
        "title": "Accuracy and interpretation",
        "text": "Agreement of successive rounded iterates is useful evidence but not a proof of accuracy. When possible evaluate f at rounding boundaries and show a sign change in a continuous interval. Check the original equation, since rearrangements may introduce restrictions or extra roots. In a model select the root that fits the physical domain."
      }
    ],
    "formulas": [
      "If f is continuous on [a,b] and f(a)f(b)<0, there is a root in (a,b).",
      "xₙ₊₁=F(xₙ); a convergent limit L satisfies L=F(L) if F is continuous there."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Show that x³+x−5=0 has a root between 1 and 2.",
        "steps": [
          "f(1)=−3 and f(2)=5.",
          "f is a continuous polynomial.",
          "A sign change guarantees a root between 1 and 2."
        ]
      },
      {
        "level": "Core",
        "question": "Rearrange x³+x−5=0 into an iteration using a cube root.",
        "steps": [
          "x³=5−x.",
          "xₙ₊₁=(5−xₙ)^(1/3), using the real cube root.",
          "A fixed point satisfies the original equation."
        ]
      },
      {
        "level": "Core",
        "question": "Use xₙ₊₁=√(3+xₙ), x₀=2, to find x₁ and x₂ to 4 decimal places.",
        "steps": [
          "x₁=√5≈2.2361.",
          "Use the unrounded √5 to obtain x₂=√(3+√5)≈2.2882."
        ]
      },
      {
        "level": "Core",
        "question": "Show that √2 rounds to 1.414 to 3 decimal places using f(x)=x²−2.",
        "steps": [
          "At 1.4135, f<0; at 1.4145, f>0.",
          "Continuity and strict increase on the positive interval bracket the unique positive root.",
          "The root lies between the two rounding boundaries, so it rounds to 1.414."
        ]
      },
      {
        "level": "Challenge",
        "question": "For xₙ₊₁=2−xₙ, x₀=0, explain why iteration fails despite a fixed point.",
        "steps": [
          "x₁=2, x₂=0; the sequence alternates indefinitely.",
          "The fixed-point equation x=2−x gives x=1.",
          "Existence of a fixed point does not guarantee convergence from a particular initial value."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Bracket a root of x³−7=0 between consecutive positive integers.",
        "hint": "Compare cubes.",
        "answer": "1³−7=−6; 2³−7=1; root in (1,2)."
      },
      {
        "level": "Core",
        "question": "Use xₙ₊₁=(6+xₙ)^(1/3), x₀=1, to find x₁ and x₂ to 3 decimal places.",
        "hint": "Retain unrounded x₁.",
        "answer": "x₁=∛7≈1.913; x₂=∛(6+∛7)≈1.993."
      },
      {
        "level": "Challenge",
        "question": "Explain why f(x)=1/x changes sign between −1 and 1 but has no zero.",
        "hint": "Check continuity at x=0.",
        "answer": "f is undefined at 0, so the sign-change theorem does not apply; 1/x cannot equal zero."
      }
    ],
    "mistakes": [
      "Do not round each iteration prematurely.",
      "A sign change across a discontinuity is insufficient.",
      "Do not claim convergence for every rearrangement."
    ],
    "exam": "Write the iteration formula and starting value, tabulate iterates with guard digits, and justify requested accuracy by checking suitable bounds when possible.",
    "application": "Numerical roots estimate operating points where two engineering relationships balance, even when no simple algebraic solution is available."
  },
  "3.7": {
    "notes": [
      {
        "title": "Vector notation and geometry",
        "text": "A position vector runs from the origin to a point; the displacement AB is b−a. Add vectors componentwise and multiply every component by a scalar. A midpoint has position vector (a+b)/2. Magnitude is Euclidean length; divide a nonzero vector by its magnitude to obtain a unit vector."
      },
      {
        "title": "Lines in space",
        "text": "The equation r=a+tb represents all points obtained by moving from a in nonzero direction b, with real parameter t. Two given points supply a direction by subtraction. For two lines compare direction vectors for proportionality; if nonparallel, solve component equations using independent parameters and verify the third. They intersect only if all components agree, otherwise they are skew. Parallel lines may coincide."
      },
      {
        "title": "Scalar product and angles",
        "text": "The dot product equals the sum of products of corresponding components, or |a||b|cos θ for nonzero vectors. It vanishes for perpendicular nonzero vectors. For the acute angle between undirected lines use the absolute dot product; for the angle between directed vectors preserve the sign."
      },
      {
        "title": "Perpendicular foot",
        "text": "For a point p and line r=a+tb, the perpendicular foot q satisfies (p−q)·b=0. Solve t=((p−a)·b)/(b·b), then evaluate q. This follows from projecting the displacement along the line. Cross products and shortest distance between skew lines are not required."
      }
    ],
    "formulas": [
      "AB=b−a; midpoint=(a+b)/2.",
      "Magnitude of (x,y,z)=√(x²+y²+z²); unit vector a/‖a‖ for a≠0.",
      "r=a+tb, b≠0.",
      "a·b=a₁b₁+a₂b₂+a₃b₃=‖a‖‖b‖cos θ.",
      "Foot parameter t=((p−a)·b)/(b·b)."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Find the unit vector in direction (2,−3,6).",
        "steps": [
          "Magnitude=√(4+9+36)=7.",
          "Unit vector (2/7,−3/7,6/7)."
        ]
      },
      {
        "level": "Core",
        "question": "Find a vector equation of the line through (1,2,3) and (4,0,5).",
        "steps": [
          "Subtract points to obtain (3,−2,2).",
          "r=(1,2,3)+t(3,−2,2), t real."
        ]
      },
      {
        "level": "Core",
        "question": "Do r=(1,0,2)+s(1,2,−1) and r=(3,4,0)+t(0,1,1) intersect?",
        "steps": [
          "Match x: 1+s=3 gives s=2.",
          "Match y: 2s=4+t gives t=0.",
          "Check z: 2−2=0+0.",
          "They intersect at (3,4,0)."
        ]
      },
      {
        "level": "Core",
        "question": "Find the angle between vectors (1,2,2) and (2,1,−2).",
        "steps": [
          "Dot product=2+2−4=0.",
          "Both magnitudes are 3.",
          "Angle=90°."
        ]
      },
      {
        "level": "Challenge",
        "question": "Find the perpendicular foot from P=(3,1,2) to r=(1,0,0)+t(1,1,0).",
        "steps": [
          "q=(1+t,t,0).",
          "p−q=(2−t,1−t,2).",
          "Dot with (1,1,0): 3−2t=0 so t=3/2.",
          "Foot=(5/2,3/2,0)."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Find the midpoint of A=(−1,3,2) and B=(5,1,−4).",
        "hint": "Average corresponding coordinates.",
        "answer": "(2,2,−1)."
      },
      {
        "level": "Core",
        "question": "Classify r=(0,0,0)+s(1,0,0) and r=(0,1,1)+t(0,1,0).",
        "hint": "Compare directions and z coordinates.",
        "answer": "Not parallel, and z=0 versus z=1 prevents intersection: skew."
      },
      {
        "level": "Challenge",
        "question": "Find the acute angle between lines with directions (1,1,0) and (−1,0,1).",
        "hint": "Use the absolute dot product for an undirected angle.",
        "answer": "cos θ=1/(√2√2)=1/2, so θ=60°."
      }
    ],
    "mistakes": [
      "A direction vector is not necessarily a position vector.",
      "Use different parameters for different lines.",
      "Check all three coordinates when testing intersection.",
      "Do not divide by a zero magnitude."
    ],
    "exam": "Write vector equations explicitly, show the component equations, and distinguish a directed-vector angle from an acute line angle.",
    "application": "Vectors represent positions and directions in 3D engineering design, including navigation paths and perpendicular projections onto a reference line."
  },
  "3.8": {
    "notes": [
      {
        "title": "Forming a model",
        "text": "Translate a statement about rate into a derivative with units. For example, a rate proportional to amount y gives dy/dt=ky; a decay rate uses a negative coefficient if k is defined positive. Specify what the independent and dependent variables mean and where the model applies."
      },
      {
        "title": "Separable equations",
        "text": "For dy/dx=f(x)g(y), rearrange to dy/g(y)=f(x)dx on intervals where g(y)≠0, integrate both sides, and use one arbitrary constant. Check constant solutions g(y)=0 separately because division may discard them. Real logarithms of variable factors require absolute values unless positivity is established."
      },
      {
        "title": "Initial conditions and interpretation",
        "text": "Use the supplied condition to fix the constant, then isolate y if possible. Check by differentiation and substitution into the original equation. Pay attention to branch choices, singularities and physical restrictions. Interpret predictions only over intervals where the solution and model remain valid."
      }
    ],
    "formulas": [
      "dy/dx=f(x)g(y) ⇒ ∫dy/g(y)=∫f(x)dx+C on g(y)≠0.",
      "dy/dt=ky ⇒ y=Ae^(kt), including A=0.",
      "For nonzero y, ∫dy/y=ln|y|+C."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "A quantity grows at a rate proportional to its size. Write a differential equation with positive constant k.",
        "steps": [
          "Let Q be the quantity and t time.",
          "Rate is dQ/dt; proportionality to Q gives dQ/dt=kQ."
        ]
      },
      {
        "level": "Core",
        "question": "Solve dy/dx=3x²y given y(0)=2.",
        "steps": [
          "For y≠0, dy/y=3x²dx.",
          "ln|y|=x³+C.",
          "y=2e^(x³), choosing the positive branch from y(0)=2.",
          "The zero solution does not satisfy the initial condition."
        ]
      },
      {
        "level": "Core",
        "question": "Solve dy/dx=2x/(y+1), y(0)=1.",
        "steps": [
          "Separate (y+1)dy=2x dx.",
          "y²/2+y=x²+C; C=3/2.",
          "(y+1)²=2x²+4.",
          "Since y(0)+1=2>0, y=−1+√(2x²+4)."
        ]
      },
      {
        "level": "Core",
        "question": "A positive mass M satisfies dM/dt=−0.2M, M(0)=50. Find when M=25.",
        "steps": [
          "M=50e^(−0.2t).",
          "e^(−0.2t)=1/2.",
          "t=5 ln 2≈3.47 time units."
        ]
      },
      {
        "level": "Challenge",
        "question": "Solve dy/dx=y² with y(0)=1 and state the maximal interval containing 0.",
        "steps": [
          "For y≠0 integrate y^(−2)dy=dx.",
          "−1/y=x+C; C=−1.",
          "y=1/(1−x).",
          "Solution containing x=0 exists on x<1; x=1 is singular. y=0 is a separate solution not satisfying y(0)=1."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Solve dy/dx=4x, y(0)=3.",
        "hint": "Integrate with respect to x.",
        "answer": "y=2x²+3."
      },
      {
        "level": "Core",
        "question": "Solve dy/dx=−3y with y(0)=7.",
        "hint": "Separate variables, use the positive initial condition.",
        "answer": "y=7e^(−3x)."
      },
      {
        "level": "Challenge",
        "question": "Solve dy/dx=2xy², y(0)=2, and give the interval containing zero.",
        "hint": "Integrate y^(−2)dy=2x dx.",
        "answer": "−1/y=x²−1/2, so y=2/(1−2x²); interval −1/√2<x<1/√2."
      }
    ],
    "mistakes": [
      "Do not lose zero or equilibrium solutions when dividing.",
      "Apply the initial condition to the integrated equation.",
      "Do not extend the solution through a singularity.",
      "Distinguish general and particular solutions."
    ],
    "exam": "State the differential equation and separate variables before integrating. Keep the arbitrary constant until the initial condition is used; explain results in the context of the model.",
    "application": "A cooling model may use dT/dt=−k(T−Tₐ) for fixed ambient temperature Tₐ, predicting exponential approach to the surroundings."
  },
  "3.9": {
    "notes": [
      {
        "title": "Cartesian form and geometry",
        "text": "A complex number z=x+iy has real part x, imaginary part y, and i²=−1. Its conjugate is x−iy, modulus √(x²+y²), and argument is the angle of its position on the Argand diagram (undefined for z=0). Determine the argument using the correct quadrant and the specified interval; the usual principal range is (−π,π]."
      },
      {
        "title": "Arithmetic and conjugate roots",
        "text": "Add and subtract components; multiply by expansion and i²=−1. For division multiply numerator and denominator by the conjugate of the nonzero denominator. A polynomial with real coefficients satisfies P(conjugate z)=conjugate P(z), so nonreal roots occur in conjugate pairs."
      },
      {
        "title": "Polar form and square roots",
        "text": "Write nonzero z=r(cos θ+i sin θ)=re^(iθ). Multiplication multiplies moduli and adds arguments; division divides moduli and subtracts arguments. Arguments may be adjusted by multiples of 2π. To find square roots, let w=a+bi, compare a²−b² and 2ab with the given components, and use a²+b²=|z|. Nonzero z has two roots of opposite sign; zero has just one distinct square root."
      },
      {
        "title": "Argand transformations and loci",
        "text": "Addition translates a point; conjugation reflects in the real axis. Multiplication by nonzero w scales by |w| and rotates by arg w; division uses reciprocal scaling and opposite rotation. |z−a| is distance from a, so equality to a positive constant defines a circle, and a strict inequality defines its interior or exterior with boundary excluded. Equal distances from distinct a and b give their perpendicular bisector. arg(z−a)=α is a ray from a with the starting point excluded."
      }
    ],
    "formulas": [
      "z=x+iy, conjugate=x−iy, modulus=√(x²+y²).",
      "z conjugate(z)=modulus(z)².",
      "z₁z₂: multiply moduli, add arguments; z₁/z₂: divide moduli, subtract arguments (z₂≠0).",
      "For w²=z=x+iy: a²−b²=x, 2ab=y, a²+b²=modulus(z)."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Find the modulus, principal argument and conjugate of −1+i.",
        "steps": [
          "Modulus=√2.",
          "Point is in quadrant II, argument=3π/4.",
          "Conjugate −1−i."
        ]
      },
      {
        "level": "Core",
        "question": "Simplify (3+4i)/(1−2i).",
        "steps": [
          "Multiply numerator and denominator by 1+2i.",
          "Numerator 3+6i+4i+8i²=−5+10i; denominator 5.",
          "Answer −1+2i."
        ]
      },
      {
        "level": "Core",
        "question": "A monic cubic with real coefficients has roots 2 and 1+2i. Find the polynomial.",
        "steps": [
          "Third root 1−2i.",
          "Conjugate pair factor (x−1)²+4=x²−2x+5.",
          "Multiply (x−2)(x²−2x+5)=x³−4x²+9x−10."
        ]
      },
      {
        "level": "Core",
        "question": "Multiply 2e^(iπ/3) by 3e^(iπ/6); also find their quotient in that order.",
        "steps": [
          "Product modulus 6, argument π/2, so product=6i.",
          "Quotient modulus 2/3, argument π/6.",
          "Quotient=(2/3)e^(iπ/6)=√3/3+i/3."
        ]
      },
      {
        "level": "Challenge",
        "question": "Find both square roots of −7+24i in exact Cartesian form.",
        "steps": [
          "Let w=a+bi; a²−b²=−7, 2ab=24.",
          "a²+b²=√(49+576)=25.",
          "a²=9, b²=16; ab=12 means same signs.",
          "Roots 3+4i and −3−4i; squaring either gives −7+24i."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Calculate (2−i)(3+2i).",
        "hint": "Expand and use i²=−1.",
        "answer": "8+i."
      },
      {
        "level": "Core",
        "question": "Sketch the locus |z−(2+i)|=3 and describe |z−(2+i)|<3.",
        "hint": "Interpret modulus as distance.",
        "answer": "Circle centred at (2,1), radius 3; strict inequality is the interior excluding its boundary."
      },
      {
        "level": "Challenge",
        "question": "Find the Cartesian equation of |z−1|=|z−(3+2i)|.",
        "hint": "Let z=x+iy and equate squared distances.",
        "answer": "(x−1)²+y²=(x−3)²+(y−2)² gives x+y=3; perpendicular bisector."
      }
    ],
    "mistakes": [
      "Use the correct quadrant for the argument.",
      "The argument of zero is undefined.",
      "Do not forget the second square root of a nonzero complex number.",
      "Exclude the vertex of an argument locus."
    ],
    "exam": "Show the conjugate multiplication or coefficient comparisons in full. For Argand sketches label axes, centre, radius, boundary inclusion and angles.",
    "application": "Complex amplitudes simplify sinusoidal signals in electrical engineering: multiplication by a complex factor changes both amplitude and phase."
  }
};
