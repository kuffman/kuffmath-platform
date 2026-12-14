export interface DetailedLesson { notes: {title:string; text:string}[]; formulas:string[]; examples:{level:string;question:string;steps:string[]}[]; practice:{level:string;question:string;hint:string;answer:string}[]; mistakes:string[]; exam:string; application:string; }
export const PURE1: Record<string, DetailedLesson> = {
  "1.1": {
    "notes": [
      {
        "title": "Completing the square",
        "text": "For a≠0, factor a from the quadratic and add and subtract (b/2a)² inside the bracket. This produces a(x+b/2a)²+c−b²/4a. The vertex has x-coordinate −b/2a; its y-coordinate is c−b²/4a. A positive a gives a minimum, a negative a a maximum."
      },
      {
        "title": "Roots and inequalities",
        "text": "The discriminant Δ=b²−4ac distinguishes two, one repeated, or no real roots as Δ is positive, zero, or negative. Factor where possible; otherwise complete the square or use the quadratic formula. For inequalities mark roots on a number line and determine signs in each interval. Include endpoints only for non-strict inequalities."
      },
      {
        "title": "Substitution and simultaneous equations",
        "text": "Eliminate one variable using the linear equation, solve the resulting quadratic, then substitute back into the linear equation. For an equation quadratic in a function, introduce u equal to that function, solve for u and recover all permitted x. For u=x² require u≥0; for u=√x require u≥0 and x≥0. Check original equations."
      }
    ],
    "formulas": [
      "Vertex form: a(x+b/(2a))²+c−b²/(4a), a≠0.",
      "Roots: x=(−b±√Δ)/(2a), Δ≥0 for real roots."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Complete the square: 2x²−12x+7.",
        "steps": [
          "2(x²−6x)+7",
          "2[(x−3)²−9]+7",
          "2(x−3)²−11",
          "Minimum (3,−11)."
        ]
      },
      {
        "level": "Core",
        "question": "Find k for which x²+kx+9=0 has a repeated root.",
        "steps": [
          "Δ=k²−36=0",
          "k=±6."
        ]
      },
      {
        "level": "Core",
        "question": "Solve 2x²+x−3>0.",
        "steps": [
          "Factor (2x+3)(x−1)",
          "Roots −3/2 and 1",
          "Positive outside: x<−3/2 or x>1."
        ]
      },
      {
        "level": "Core",
        "question": "Solve y=x+1 and x²+y²=25.",
        "steps": [
          "x²+(x+1)²=25",
          "2x²+2x−24=0",
          "(x+4)(x−3)=0",
          "Pairs (−4,−3), (3,4)."
        ]
      },
      {
        "level": "Challenge",
        "question": "Solve x⁴−13x²+36=0.",
        "steps": [
          "Let u=x²≥0",
          "u²−13u+36=(u−4)(u−9)",
          "u=4 or 9",
          "x=±2 or ±3."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Find the vertex of x²+8x+3.",
        "hint": "Complete the square.",
        "answer": "(x+4)²−13; vertex (−4,−13)."
      },
      {
        "level": "Core",
        "question": "Solve x²−9x+20≤0.",
        "hint": "Factor first.",
        "answer": "(x−4)(x−5)≤0, so 4≤x≤5."
      },
      {
        "level": "Challenge",
        "question": "Solve √x+x=6.",
        "hint": "Use u=√x≥0.",
        "answer": "u²+u−6=0 gives u=2 (reject −3), so x=4."
      }
    ],
    "mistakes": [
      "Dividing an inequality by a negative reverses its direction.",
      "Do not discard either sign when taking a square root.",
      "Always check substitution restrictions."
    ],
    "exam": "Show factorisation or formula substitution, then justify inequality intervals. For a parameter question explicitly connect the discriminant to the requested root condition.",
    "application": "A ball's height model h(t)=−5t²+20t+1 has maximum 21 m at t=2 s; the quadratic model applies only while airborne."
  },
  "1.2": {
    "notes": [
      {
        "title": "Domain and range",
        "text": "A function maps each input in its domain to exactly one output. Range means attained outputs, not every possible real number. A denominator cannot vanish and a real square root requires a non-negative radicand. Use turning points and endpoints to determine ranges; distinguish included and excluded endpoints."
      },
      {
        "title": "Composition and inverse",
        "text": "gf means g(f(x)): apply f first. A composition on the whole domain requires the range of f to lie within the domain of g; otherwise restrict the domain. A one-to-one function has distinct outputs for distinct inputs. Test using horizontal lines, or monotonicity in simple cases. To invert, rearrange y=f(x) for x and exchange variable names; swap domain and range. Graphs reflect across y=x."
      },
      {
        "title": "Transformations",
        "text": "Adding a outside f moves the graph vertically; adding a inside moves it horizontally left by a. Multiplying outside scales y by a, multiplying inside scales x by 1/a (a≠0). Negative factors also reflect: outside across x-axis, inside across y-axis. Track a point through combined transformations instead of guessing their order."
      }
    ],
    "formulas": [
      "f(x)+a: (x,y)→(x,y+a); f(x+a): (x,y)→(x−a,y).",
      "af(x): (x,y)→(x,ay); f(ax): (x,y)→(x/a,y), a≠0."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Find range of f(x)=(x−2)²+3, x≥2.",
        "steps": [
          "Square is nonnegative and takes every value ≥0",
          "Minimum 3 at x=2",
          "Range [3,∞)."
        ]
      },
      {
        "level": "Core",
        "question": "f(x)=2x+1, g(x)=x². Find gf and fg.",
        "steps": [
          "gf(x)=(2x+1)²",
          "fg(x)=2x²+1",
          "Order matters."
        ]
      },
      {
        "level": "Core",
        "question": "Invert f(x)=(x−1)², x≥1.",
        "steps": [
          "y=(x−1)²",
          "Take nonnegative square root since x≥1",
          "x=1+√y",
          "Inverse 1+√x, domain x≥0, range ≥1."
        ]
      },
      {
        "level": "Core",
        "question": "Map (2,3) on y=f(x) to y=−2f(x+4)+1.",
        "steps": [
          "New input satisfies x+4=2, hence x=−2",
          "New output −2×3+1=−5",
          "Point (−2,−5)."
        ]
      },
      {
        "level": "Challenge",
        "question": "f(x)=x−3 on x≥3, g(x)=√x. Find gf and its inverse.",
        "steps": [
          "Range f is [0,∞), compatible with g",
          "gf(x)=√(x−3)",
          "y²=x−3",
          "Inverse x²+3 for x≥0."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Find domain of 1/(x−5).",
        "hint": "Exclude denominator zero.",
        "answer": "All real x except 5."
      },
      {
        "level": "Core",
        "question": "Invert f(x)=5−2x on real numbers.",
        "hint": "Rearrange y=5−2x.",
        "answer": "f⁻¹(x)=(5−x)/2."
      },
      {
        "level": "Challenge",
        "question": "Describe y=3f(2x−6)−1.",
        "hint": "Write inside as 2(x−3).",
        "answer": "Horizontal scale 1/2 then translate right 3; vertical scale 3 then down 1."
      }
    ],
    "mistakes": [
      "Inverse is not reciprocal.",
      "Inside translations have opposite sign.",
      "Specify domain restrictions for inverses and composites."
    ],
    "exam": "State domains and ranges with inequalities. In graph sketches label intercepts, endpoints and the mirror line when relevant.",
    "application": "Calibration of a sensor with output V=0.4T+2 can be inverted to recover temperature T=(V−2)/0.4, within its calibrated range."
  },
  "1.3": {
    "notes": [
      {
        "title": "Straight lines",
        "text": "Gradient measures change in y per unit change in x. Use point-gradient form when a point and slope are known, or general form for vertical lines. Parallel nonvertical lines have equal slopes; perpendicular nonvertical slopes multiply to −1. A vertical line is perpendicular to a horizontal line. Midpoints average coordinates; distance follows Pythagoras."
      },
      {
        "title": "Circles",
        "text": "A circle is the locus of points at distance r from centre (a,b). Expanding its equation produces x²+y²+2gx+2fy+c=0; complete both squares to recover centre (−g,−f) and radius √(g²+f²−c), requiring positive radius squared. A tangent is perpendicular to the radius at contact. An angle subtended by a diameter is a right angle."
      },
      {
        "title": "Intersections",
        "text": "Substitute the line equation into the curve equation. Real solutions give intersections; a repeated root indicates tangency in the usual line-circle or line-quadratic case. The discriminant gives parameter conditions for two, one or no intersections. Recover both coordinates and check."
      }
    ],
    "formulas": [
      "m=(y₂−y₁)/(x₂−x₁); y−y₁=m(x−x₁).",
      "Distance=√((x₂−x₁)²+(y₂−y₁)²); midpoint=((x₁+x₂)/2,(y₁+y₂)/2).",
      "Circle: (x−a)²+(y−b)²=r²."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Line through (1,2) and (5,10).",
        "steps": [
          "m=8/4=2",
          "y−2=2(x−1)",
          "y=2x."
        ]
      },
      {
        "level": "Core",
        "question": "Perpendicular bisector of (0,2) and (4,4).",
        "steps": [
          "Midpoint (2,3)",
          "Original gradient 1/2, perpendicular −2",
          "y−3=−2(x−2)",
          "y=−2x+7."
        ]
      },
      {
        "level": "Core",
        "question": "Find centre and radius: x²+y²−6x+4y−12=0.",
        "steps": [
          "Complete squares: (x−3)²+(y+2)²=25",
          "Centre (3,−2), radius 5."
        ]
      },
      {
        "level": "Core",
        "question": "Tangent to x²+y²=25 at (4,3).",
        "steps": [
          "Radius slope 3/4",
          "Tangent slope −4/3",
          "y−3=−4(x−4)/3",
          "4x+3y=25."
        ]
      },
      {
        "level": "Challenge",
        "question": "Find k so y=x+k touches y=x².",
        "steps": [
          "x²−x−k=0",
          "Discriminant 1+4k=0",
          "k=−1/4, contact x=1/2."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Distance between (−1,2) and (2,6).",
        "hint": "Pythagoras.",
        "answer": "√(9+16)=5."
      },
      {
        "level": "Core",
        "question": "Find intersections of y=3 and x²+y²=25.",
        "hint": "Substitute y.",
        "answer": "x²=16, points (±4,3)."
      },
      {
        "level": "Challenge",
        "question": "For what k does y=k intersect x²+y²=9 twice?",
        "hint": "Consider radius.",
        "answer": "−3<k<3."
      }
    ],
    "mistakes": [
      "Vertical slopes are undefined, not zero.",
      "Radius is the square root of the completed-square constant.",
      "Check both coordinates of intersections."
    ],
    "exam": "For tangency use geometry or a repeated root as appropriate; implicit differentiation is not required for Paper 1.",
    "application": "A circular coverage region centred at (3,−2) with radius 5 can be tested using the squared distance to a location."
  },
  "1.4": {
    "notes": [
      {
        "title": "Radians",
        "text": "One radian is the central angle subtending an arc equal to its radius. A full turn is 2π radians =360°. Convert degrees to radians by multiplying by π/180, and reverse by multiplying by 180/π."
      },
      {
        "title": "Sectors and segments",
        "text": "Arc length follows from the definition s=rθ. Sector area is the fraction θ/(2π) of the circle area, giving A=r²θ/2. Perimeter of a sector is arc plus two radii. For a minor segment subtract the triangle area r²sinθ/2 from the sector area; use a consistent radian angle."
      },
      {
        "title": "Combined geometry",
        "text": "A chord of central angle θ has length 2r sin(θ/2), from two right triangles. For a major sector use 2π−θ if θ is the minor angle. Draw a diagram to identify which boundaries or regions are requested. Exact answers involving π are preferable when requested."
      }
    ],
    "formulas": [
      "θ(rad)=θ(deg)π/180; s=rθ; A=½r²θ.",
      "Minor segment area=½r²(θ−sinθ), 0≤θ≤π."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Convert 150° to radians.",
        "steps": [
          "150π/180=5π/6."
        ]
      },
      {
        "level": "Core",
        "question": "Radius 8 cm, angle π/4: arc and sector area.",
        "steps": [
          "s=8π/4=2π cm",
          "A=½×64×π/4=8π cm²."
        ]
      },
      {
        "level": "Core",
        "question": "Radius 5 cm, arc 12 cm. Find angle and perimeter.",
        "steps": [
          "θ=12/5=2.4 rad",
          "Perimeter=12+10=22 cm."
        ]
      },
      {
        "level": "Core",
        "question": "Find minor segment area for r=6, θ=π/3.",
        "steps": [
          "Sector=6π",
          "Triangle=18 sin(π/3)=9√3",
          "Segment=6π−9√3 cm²."
        ]
      },
      {
        "level": "Challenge",
        "question": "Sector perimeter 20 cm and angle 2 rad. Find area.",
        "steps": [
          "20=r(2+2)",
          "r=5",
          "A=½×25×2=25 cm²."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Convert π/8 to degrees.",
        "hint": "Multiply by 180/π.",
        "answer": "22.5°."
      },
      {
        "level": "Core",
        "question": "Radius 10, chord subtends π/3. Find chord length.",
        "hint": "Use half-angle geometry.",
        "answer": "2×10 sin(π/6)=10."
      },
      {
        "level": "Challenge",
        "question": "Sector area 36 cm² and radius 6 cm. Find arc length.",
        "hint": "First find θ.",
        "answer": "θ=2 rad; arc=12 cm."
      }
    ],
    "mistakes": [
      "Never insert degree values directly into s=rθ.",
      "A sector perimeter includes radii.",
      "A segment is not a sector."
    ],
    "exam": "Draw and label the central angle and distinguish exact π answers from rounded values. Use radian calculator mode.",
    "application": "A wheel radius 0.3 m rotating through 5 rad travels 1.5 m if it rolls without slipping."
  },
  "1.5": {
    "notes": [
      {
        "title": "Graphs and exact values",
        "text": "Sine and cosine have period 2π and range [−1,1]; tangent has period π, zeros at integer multiples of π and vertical asymptotes at π/2+kπ. Exact values for 30°,45°,60° follow from right triangles. Use quadrant signs to obtain related angles. For y=a sin(bx+c)+d, amplitude |a| and period 2π/|b| when a,b≠0; tangent has no amplitude."
      },
      {
        "title": "Inverse functions",
        "text": "The principal values of arcsin are in [−π/2,π/2], arccos in [0,π], arctan in (−π/2,π/2). These give only one angle. For equations list all angles in the transformed interval, using symmetry and periodicity, then recover x. General solution forms are not required in Paper 1."
      },
      {
        "title": "Identities",
        "text": "sin²θ+cos²θ=1 follows from the unit circle; tanθ=sinθ/cosθ when cosθ≠0. Use these to express an equation in one trig function. If factoring, do not divide by a possibly zero trig factor; solve each branch. When proving identities, preserve the common domain."
      }
    ],
    "formulas": [
      "sin(30°,45°,60°)=(1/2,√2/2,√3/2); cosine values reverse; tangent is their ratio.",
      "sin²θ+cos²θ=1; tanθ=sinθ/cosθ (cosθ≠0)."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Find exact cos 150° and tan 135°.",
        "steps": [
          "Reference angles 30° and 45°",
          "Both negative in quadrant II",
          "−√3/2 and −1."
        ]
      },
      {
        "level": "Core",
        "question": "For y=2cos(3x)−1, give range and period in radians.",
        "steps": [
          "Amplitude 2, midline −1",
          "Range [−3,1]",
          "Period 2π/3."
        ]
      },
      {
        "level": "Core",
        "question": "Solve cos x=−1/2 for 0≤x≤2π.",
        "steps": [
          "Reference π/3",
          "Quadrants II and III",
          "x=2π/3,4π/3."
        ]
      },
      {
        "level": "Core",
        "question": "Solve sin 2x=1/2 for 0°≤x≤360°.",
        "steps": [
          "2x ranges 0°–720°",
          "2x=30°,150°,390°,510°",
          "x=15°,75°,195°,255°."
        ]
      },
      {
        "level": "Challenge",
        "question": "Solve 2sin²x=cos x+1 for 0°≤x≤360°.",
        "steps": [
          "Use sin²x=1−cos²x",
          "2cos²x+cos x−1=0",
          "(2cos x−1)(cos x+1)=0",
          "x=60°,180°,300°."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Find sin 225° exactly.",
        "hint": "Quadrant III.",
        "answer": "−√2/2."
      },
      {
        "level": "Core",
        "question": "Solve tan x=1 for 0≤x≤2π.",
        "hint": "Period π.",
        "answer": "π/4,5π/4."
      },
      {
        "level": "Challenge",
        "question": "Solve sin x cos x=sin x for 0°≤x≤360°.",
        "hint": "Factor sin x.",
        "answer": "sin x(cos x−1)=0; x=0°,180°,360°."
      }
    ],
    "mistakes": [
      "Check calculator angle mode.",
      "Do not miss solutions after multiplying the angle.",
      "Do not divide away zero factors."
    ],
    "exam": "Write the transformed interval before solving; use exact values where possible and one decimal place for degree answers unless specified otherwise.",
    "application": "A sinusoidal model for oscillation can be read using amplitude, period and vertical offset."
  },
  "1.6": {
    "notes": [
      {
        "title": "Arithmetic sequences",
        "text": "An arithmetic progression adds a fixed difference d each step. Its nth term is a+(n−1)d. Pairing terms from opposite ends gives twice the sum as n times first plus last, so Sₙ=n(2a+(n−1)d)/2. Three consecutive terms satisfy 2b=a+c."
      },
      {
        "title": "Geometric sequences",
        "text": "A geometric progression multiplies by fixed ratio r. Its nth term is arⁿ⁻¹. Subtract rSₙ from Sₙ to cancel interior terms, yielding Sₙ=a(1−rⁿ)/(1−r) for r≠1; if r=1 use na. For |r|<1, rⁿ→0 and S∞=a/(1−r). For nonzero consecutive geometric terms, b²=ac; verify a common ratio if zeros arise."
      },
      {
        "title": "Binomial expansion",
        "text": "For positive integer n, selecting r factors of b from n copies of (a+b) gives coefficient nCr=n!/[r!(n−r)!]. The r-indexed term is nCr aⁿ⁻ʳbʳ, starting at r=0. Match powers when finding a coefficient; preserve negative signs and constants. Rational-power expansions belong to Paper 3."
      }
    ],
    "formulas": [
      "AP: uₙ=a+(n−1)d; Sₙ=n(a+uₙ)/2.",
      "GP: uₙ=arⁿ⁻¹; Sₙ=a(1−rⁿ)/(1−r); S∞=a/(1−r) only |r|<1.",
      "nCr=n!/(r!(n−r)!), 0≤r≤n."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "AP 7,11,15,… find u₁₀ and S₁₀.",
        "steps": [
          "a=7,d=4",
          "u₁₀=43",
          "S₁₀=10(7+43)/2=250."
        ]
      },
      {
        "level": "Core",
        "question": "AP u₄=14, u₉=34. Find a,d.",
        "steps": [
          "a+3d=14,a+8d=34",
          "5d=20,d=4",
          "a=2."
        ]
      },
      {
        "level": "Core",
        "question": "GP 3,6,12,… find sum of first 6 terms.",
        "steps": [
          "a=3,r=2",
          "S₆=3(1−64)/(1−2)=189."
        ]
      },
      {
        "level": "Core",
        "question": "Sum to infinity 8−4+2−1+…",
        "steps": [
          "a=8,r=−1/2",
          "Absolute ratio is below 1",
          "S∞=8/(1+1/2)=16/3."
        ]
      },
      {
        "level": "Challenge",
        "question": "Coefficient of x³ in (2−x)⁵.",
        "steps": [
          "Select r=3",
          "5C3×2²×(−1)³",
          "Coefficient −40."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Find u₈ in AP 5,2,−1,…",
        "hint": "d=−3.",
        "answer": "5+7(−3)=−16."
      },
      {
        "level": "Core",
        "question": "GP first term 12 and infinite sum 16. Find r.",
        "hint": "Use S∞.",
        "answer": "16=12/(1−r), r=1/4."
      },
      {
        "level": "Challenge",
        "question": "Coefficient of x² in (1+3x)⁴.",
        "hint": "Choose two x factors.",
        "answer": "4C2×9=54."
      }
    ],
    "mistakes": [
      "Use n−1 in nth-term formulas.",
      "Check convergence before using infinite sum.",
      "The binomial index starts at zero."
    ],
    "exam": "Write a,d or a,r explicitly; in binomial questions show the coefficient term rather than expanding unnecessarily.",
    "application": "A sequence of idealized signal reflections decreasing by a factor 0.2 has total amplitude 1.25 times its first contribution under a same-sign linear model."
  },
  "1.7": {
    "notes": [
      {
        "title": "Meaning and rules",
        "text": "A secant slope approaches the tangent slope as the second point approaches the first. The derivative f′(x) measures local rate, and f″(x) measures change in slope. For rational n, d(xⁿ)/dx=nxⁿ⁻¹ wherever defined and differentiable. Constants differentiate to zero; sums and constant multiples differentiate term by term. For composite functions use chain rule: outer derivative at inner input times inner derivative."
      },
      {
        "title": "Tangents, normals and rates",
        "text": "At x=a calculate y=f(a), gradient f′(a), then use point-gradient form. Normal slope is −1/f′(a) when the derivative is nonzero; a horizontal tangent has vertical normal. For linked rates, express one variable in terms of another and multiply derivatives, retaining units. Positive derivative implies increasing locally, negative implies decreasing; use intervals and domain."
      },
      {
        "title": "Stationary points",
        "text": "Solve f′(x)=0, find y and classify using f″>0 for minimum, f″<0 for maximum. If f″=0 the test is inconclusive; inspect the sign of f′ on either side. A sign change from + to − gives maximum, − to + minimum. For sketches use intercepts, stationary points, domain and endpoint behaviour. Formal first-principles differentiation and inflexion classification are not required in Paper 1."
      }
    ],
    "formulas": [
      "d(xⁿ)/dx=nxⁿ⁻¹; d[f(g(x))]/dx=f′(g(x))g′(x).",
      "dy/dt=(dy/dx)(dx/dt); tangent y−f(a)=f′(a)(x−a)."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Differentiate 4x³−5x+7.",
        "steps": [
          "Apply power rule termwise",
          "12x²−5."
        ]
      },
      {
        "level": "Core",
        "question": "Differentiate √(2x+5), x>−5/2.",
        "steps": [
          "Outer exponent 1/2",
          "Multiply by inner derivative 2",
          "1/√(2x+5)."
        ]
      },
      {
        "level": "Core",
        "question": "Find tangent to y=x³ at x=2.",
        "steps": [
          "Point (2,8), gradient 12",
          "y−8=12(x−2)",
          "y=12x−16."
        ]
      },
      {
        "level": "Core",
        "question": "Find and classify stationary points of y=x³−3x.",
        "steps": [
          "y′=3x²−3=0 at x=±1",
          "y″=6x",
          "At −1 maximum (−1,2)",
          "At 1 minimum (1,−2)."
        ]
      },
      {
        "level": "Challenge",
        "question": "Radius increases 0.2 cm/s. Find circle area rate at r=5 cm.",
        "steps": [
          "A=πr²",
          "dA/dt=2πr dr/dt",
          "2π cm²/s."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Differentiate 3/x² for x≠0.",
        "hint": "Write 3x⁻².",
        "answer": "−6/x³."
      },
      {
        "level": "Core",
        "question": "Normal to y=x² at x=1.",
        "hint": "Point (1,1), slope tangent 2.",
        "answer": "y−1=−(x−1)/2."
      },
      {
        "level": "Challenge",
        "question": "Find minimum of y=x⁴−4x² on real x.",
        "hint": "Solve derivative and classify.",
        "answer": "y′=4x(x²−2); minima at x=±√2, y=−4; x=0 local maximum."
      }
    ],
    "mistakes": [
      "Multiply by inner derivative.",
      "Do not confuse gradient with y-coordinate.",
      "Second derivative zero does not prove a minimum."
    ],
    "exam": "Show the derivative, equation for stationary points, coordinates and classification. For rates include units and signs.",
    "application": "A displacement model s(t)=2t²+3t has velocity 4t+3 and acceleration 4 in consistent SI units."
  },
  "1.8": {
    "notes": [
      {
        "title": "Antiderivatives",
        "text": "Integration reverses differentiation. For rational n≠−1 and nonzero a, ∫(ax+b)ⁿ dx=(ax+b)ⁿ⁺¹/[a(n+1)]+C on intervals where defined. Divide by the inner slope and add the arbitrary constant. For a curve through a given point substitute its coordinates to determine C. The logarithmic case n=−1 is a Paper 3 technique."
      },
      {
        "title": "Definite integrals and areas",
        "text": "For a continuous integrand evaluate F(b)−F(a). At a simple singular endpoint take a one-sided limit; a finite limit is required for convergence. Signed integral is not necessarily geometric area: split at crossings and integrate upper minus lower on each interval. Find intersections algebraically before setting bounds."
      },
      {
        "title": "Volumes of revolution",
        "text": "A cross-section perpendicular to the rotation axis has area πR² for a disk or π(R²−r²) for a washer, with nonnegative outer and inner distances to the axis. Integrate with respect to x for rotation about x-axis, or y for y-axis. Split intervals if the cross-section geometry changes. Do not square the difference of radii."
      }
    ],
    "formulas": [
      "∫(ax+b)ⁿ dx=(ax+b)ⁿ⁺¹/[a(n+1)]+C, n≠−1, a≠0.",
      "Area=∫(upper−lower) dx; volume=π∫(R²−r²) dx or dy."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "Integrate 6x²−4x+3.",
        "steps": [
          "Raise powers and divide",
          "2x³−2x²+3x+C."
        ]
      },
      {
        "level": "Core",
        "question": "Find y if dy/dx=4x+1 and y(2)=7.",
        "steps": [
          "Integrate y=2x²+x+C",
          "7=8+2+C",
          "C=−3, y=2x²+x−3."
        ]
      },
      {
        "level": "Core",
        "question": "Evaluate ∫₀¹ x⁻¹/² dx as an improper integral.",
        "steps": [
          "Antiderivative 2√x",
          "Integrate from ε to 1: 2−2√ε",
          "Limit ε→0⁺ equals 2."
        ]
      },
      {
        "level": "Core",
        "question": "Find area between y=x and y=x² on [0,1].",
        "steps": [
          "x≥x² on this interval",
          "Integrate x−x²",
          "[x²/2−x³/3]₀¹=1/6."
        ]
      },
      {
        "level": "Challenge",
        "question": "Rotate region between y=2 and y=x+2, 0≤x≤1, about x-axis.",
        "steps": [
          "Outer radius x+2, inner 2",
          "π∫₀¹((x+2)²−4) dx",
          "π[x³/3+2x²]₀¹=7π/3."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Integrate (3x+1)².",
        "hint": "Divide by 3×3.",
        "answer": "(3x+1)³/9+C."
      },
      {
        "level": "Core",
        "question": "Find geometric area between y=x−1 and x-axis on [0,3].",
        "hint": "Split at 1.",
        "answer": "Triangle areas 1/2 and 2, total 5/2."
      },
      {
        "level": "Challenge",
        "question": "Rotate x=y², 0≤y≤2, bounded by y-axis, about y-axis.",
        "hint": "Disk radius y².",
        "answer": "π∫₀² y⁴ dy=32π/5."
      }
    ],
    "mistakes": [
      "Remember +C only for indefinite integrals.",
      "Do not evaluate at a singular endpoint without a limit.",
      "Use squared radii difference, not squared thickness."
    ],
    "exam": "Show antiderivative and bounds, mark crossings, and give area or volume units. Keep exact values until final rounding.",
    "application": "A rotationally symmetric component can be modelled by a radius function and its material volume calculated using washers."
  }
};
