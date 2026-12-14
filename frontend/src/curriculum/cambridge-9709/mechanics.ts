import type { DetailedLesson } from "./pure1";

export const MECHANICS: Partial<Record<string, DetailedLesson>> = {
  "4.1": {
    "notes": [
      {
        "title": "Free-body diagrams and idealisation",
        "text": "Model an object as a particle when its rotation and dimensions are irrelevant. Isolate one particle and draw only forces acting on it: weight vertically downward, normal reaction perpendicular to the contact, friction parallel to the contact, tension along a taut string and any applied forces. A smooth surface has zero friction; real surfaces need not be smooth. Choose axes that simplify the calculation, usually parallel and perpendicular to a slope."
      },
      {
        "title": "Resolving and combining forces",
        "text": "If a force of magnitude F makes angle θ with the positive horizontal, its signed components are F cos θ and F sin θ. Add components separately; the resultant magnitude is the square root of the sum of the squared components. Determine its direction using the signs of both components, not just the calculator arctangent. On a slope inclined at θ to the horizontal, the weight components are mg sin θ down the slope and mg cos θ into the slope."
      },
      {
        "title": "Equilibrium and contact",
        "text": "Equilibrium means the resultant force is zero in every direction, not that every individual force is zero. The normal reaction is determined by perpendicular force balance when there is no perpendicular acceleration. Static friction opposes the tendency to slip, and its magnitude can be anywhere from zero to μR. At limiting equilibrium it is exactly μR. A computed required friction greater than μR means the assumed equilibrium is impossible. A negative required normal reaction indicates loss of contact, not an attractive normal force."
      },
      {
        "title": "Newton’s third law",
        "text": "An interaction generates equal and opposite forces on different objects, of the same type. Weight and normal reaction on a stationary block are not a third-law pair. The partner of the normal reaction on the block is the contact force the block exerts on the surface; the partner of its weight is its gravitational attraction on Earth."
      }
    ],
    "formulas": [
      "Horizontal and vertical components: Fₓ = F cos θ, Fᵧ = F sin θ (θ measured from positive horizontal).",
      "Resultant magnitude: √(Fₓ² + Fᵧ²).",
      "Equilibrium: ΣFₓ = 0 and ΣFᵧ = 0.",
      "Static friction: 0 ≤ F ≤ μR; at limiting equilibrium F = μR.",
      "Weight W = mg; use g = 10 m/s² unless specified."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "A 20 N force acts at 30° above the horizontal. Find its horizontal and vertical components.",
        "steps": [
          "Horizontal = 20 cos 30° = 10√3 N.",
          "Vertical = 20 sin 30° = 10 N.",
          "Both components are positive in rightward/upward axes."
        ]
      },
      {
        "level": "Core",
        "question": "A particle experiences 8 N east and 6 N north. Find the resultant and the force needed for equilibrium.",
        "steps": [
          "Resultant magnitude = √(8²+6²) = 10 N.",
          "Direction = tan⁻¹(6/8) = 36.9° north of east.",
          "Equilibrating force is 10 N, 36.9° south of west."
        ]
      },
      {
        "level": "Core",
        "question": "A 6 kg block rests on a rough horizontal floor. It is pulled by 20 N at 30° above horizontal. μ=0.5, g=10. Can it remain at rest?",
        "steps": [
          "Vertical balance: R+10=60, so R=50 N.",
          "Horizontal friction required = 10√3 ≈17.3 N.",
          "Maximum static friction = 0.5×50=25 N.",
          "Since 17.3≤25, equilibrium is possible; actual friction is 17.3 N opposite the pull."
        ]
      },
      {
        "level": "Core",
        "question": "A 4 kg particle rests on a rough slope at 30°. Find the least coefficient of friction for equilibrium (g=10).",
        "steps": [
          "Weight along slope = 40 sin30° =20 N downwards.",
          "R=40 cos30°=20√3 N.",
          "At impending slip, friction acts uphill with magnitude 20 N.",
          "μ_min=20/(20√3)=1/√3≈0.577."
        ]
      },
      {
        "level": "Challenge",
        "question": "A 50 N weight is held by two light strings making 30° and 60° with the horizontal on opposite sides. Find tensions.",
        "steps": [
          "Let A be tension in 30° string, B in 60° string.",
          "Horizontal equilibrium: A cos30° = B cos60°, so B=√3 A.",
          "Vertical equilibrium: A sin30° + B sin60°=50.",
          "A/2+3A/2=50, so A=25 N, B=25√3≈43.3 N."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "A 5 kg block is at rest on a smooth horizontal table. Find the normal reaction (g=10).",
        "hint": "Resolve vertically.",
        "answer": "R=mg=50 N; friction is zero."
      },
      {
        "level": "Core",
        "question": "A 10 kg block on a horizontal surface has μ=0.25. A horizontal force of 18 N acts on it. Find static friction if it is initially at rest (g=10).",
        "hint": "Compare required friction with μR.",
        "answer": "R=100 N; μR=25 N. Actual friction=18 N opposing the applied force."
      },
      {
        "level": "Challenge",
        "question": "A 10 kg particle is held on a smooth 30° slope by a taut string parallel to the slope. Find tension and normal reaction (g=10).",
        "hint": "Resolve along and perpendicular to slope.",
        "answer": "T=100 sin30°=50 N; R=100 cos30°=50√3≈86.6 N."
      }
    ],
    "mistakes": [
      "Do not set friction equal to μR unless limiting equilibrium is stated or established.",
      "The normal reaction is not automatically mg.",
      "Resolve weight using the slope angle, not an assumed angle to the vertical.",
      "Third-law pairs act on different objects."
    ],
    "exam": "Begin with a labelled force diagram and choose axes. Write two independent equilibrium equations before substituting values. For friction questions state the direction and test the limiting value. Give forces in newtons and avoid early rounding.",
    "application": "An idealised cable-supported sensor weighing 50 N can be analysed with the two-string example. Cable angles affect tension: a nearly horizontal support may carry a much larger tension than its share of the weight. Real support designs require additional structural checks."
  },
  "4.2": {
    "notes": [
      {
        "title": "Signed motion in one dimension",
        "text": "Choose a positive direction and an origin. Displacement is the signed change of position; distance is the total length travelled and is never negative. Velocity is signed, speed is its absolute value, and acceleration describes the change of velocity. A negative acceleration does not necessarily mean slowing down: speed decreases when velocity and acceleration have opposite signs."
      },
      {
        "title": "Reading motion graphs",
        "text": "On a displacement–time graph the tangent gradient is velocity. On a velocity–time graph the gradient is acceleration and the signed area is displacement. To calculate distance, add the magnitudes of the areas on either side of the time axis. A change of direction occurs when velocity changes sign, not merely whenever velocity is zero."
      },
      {
        "title": "Constant acceleration",
        "text": "With initial velocity u, final velocity v, acceleration a, elapsed time t and displacement s, the velocity relation v=u+at follows by integrating constant acceleration. Average velocity is (u+v)/2, so s=(u+v)t/2; substituting v=u+at gives s=ut+½at². Eliminating t gives v²=u²+2as. Use these only for an interval of constant acceleration; solve separate phases with matching boundary velocities and times."
      },
      {
        "title": "Variable acceleration and multiple particles",
        "text": "For position x(t), differentiate to obtain v(t) and differentiate again for a(t). Conversely integrate acceleration with the initial velocity to obtain velocity, then integrate with the initial position to obtain position. Meeting problems equate positions at the same physical time, not distances travelled or velocities. When finding total distance, split at all sign-changing roots of v(t) within the specified interval."
      }
    ],
    "formulas": [
      "v=u+at; s=ut+½at²; s=½(u+v)t; v²=u²+2as (constant a only).",
      "v=dx/dt; a=dv/dt=d²x/dt².",
      "Displacement = ∫v dt; distance = ∫|v| dt.",
      "Change of velocity = ∫a dt."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "A train moving at 4 m/s accelerates uniformly at 3 m/s² for 6 s. Find final velocity and displacement.",
        "steps": [
          "v=4+3×6=22 m/s.",
          "s=4×6+½×3×6²=78 m.",
          "Check: average velocity (4+22)/2=13 m/s; 13×6=78 m."
        ]
      },
      {
        "level": "Core",
        "question": "A particle has initial velocity 12 m/s and acceleration −4 m/s² for 5 s. Find displacement and distance.",
        "steps": [
          "v=12−4t, so velocity changes sign at t=3 s.",
          "Displacement after 5 s=12×5−2×25=10 m.",
          "First phase displacement=12×3−2×9=18 m.",
          "Second phase displacement=10−18=−8 m.",
          "Distance=18+8=26 m."
        ]
      },
      {
        "level": "Core",
        "question": "A velocity–time graph increases linearly from 0 to 12 m/s in 4 s, stays at 12 for 3 s, then falls linearly to zero in 2 s. Find distance and accelerations.",
        "steps": [
          "Areas: ½×4×12=24 m, 3×12=36 m, ½×2×12=12 m.",
          "Velocity is non-negative, so total distance=72 m.",
          "Gradients in order: 3, 0, −6 m/s²."
        ]
      },
      {
        "level": "Core",
        "question": "A particle has a(t)=6t−4 m/s², v(0)=2 m/s, x(0)=5 m. Find v(t), x(t) and its position at t=2.",
        "steps": [
          "Integrate: v=3t²−4t+C, so C=2.",
          "Integrate again: x=t³−2t²+2t+D, so D=5.",
          "At t=2, x=8−8+4+5=9 m."
        ]
      },
      {
        "level": "Challenge",
        "question": "A starts from x=0 at 3 m/s with constant acceleration 2 m/s². B starts simultaneously at x=20 m and moves towards A at 1 m/s. When and where do they meet?",
        "steps": [
          "Use rightward positive: x_A=3t+t², x_B=20−t.",
          "Equate positions: t²+4t−20=0.",
          "t=−2±2√6; retain positive time ≈2.90 s.",
          "x=20−t=22−2√6≈17.1 m."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "A vehicle accelerates from 5 to 17 m/s in 4 s uniformly. Find acceleration and displacement.",
        "hint": "Use v=u+at and mean velocity.",
        "answer": "a=3 m/s²; s=(5+17)×4/2=44 m."
      },
      {
        "level": "Core",
        "question": "A particle has v=8−2t for 0≤t≤6. Find distance travelled.",
        "hint": "Split at v=0.",
        "answer": "Turn at 4 s. Forward distance=16 m, backward distance=4 m; total=20 m."
      },
      {
        "level": "Challenge",
        "question": "A particle has v=3t²−12t+9 m/s on 0≤t≤4. Find total distance.",
        "hint": "Factor v and split at t=1 and t=3.",
        "answer": "Antiderivative S=t³−6t²+9t. Values S(0)=0, S(1)=4, S(3)=0, S(4)=4. Distance=4+4+4=12 m."
      }
    ],
    "mistakes": [
      "Do not use constant-acceleration formulae when a varies.",
      "Do not confuse distance with displacement across a reversal.",
      "Retain signs in the equations and use a consistent time origin.",
      "A horizontal displacement–time graph means zero velocity, not constant nonzero velocity."
    ],
    "exam": "List known quantities with signs and units, then choose an equation with only one unknown. For a graph label gradients and signed areas. In multi-stage problems state the time interval and carry the final velocity of one stage into the next.",
    "application": "A test trolley accelerates, cruises and brakes along a straight track. Its displacement and distance follow from velocity–time areas; acceleration is the graph slope. Real motion may have variable acceleration, so constant-acceleration models should be used only for justified intervals."
  },
  "4.3": {
    "notes": [
      {
        "title": "Linear momentum",
        "text": "Momentum is the product of mass and velocity and has direction. In one-dimensional motion, use a signed velocity relative to one fixed positive direction. The SI unit is kg m/s. A stationary object has zero momentum, but opposite velocities can yield a nonzero individual momentum and zero system momentum."
      },
      {
        "title": "Conservation in a direct impact",
        "text": "When external impulse along the line of motion is negligible during the collision, total momentum of the chosen system is conserved. Equate the sum of signed momenta before and after impact. For two bodies with masses m₁ and m₂, write m₁u₁+m₂u₂=m₁v₁+m₂v₂. This is one equation: if both final velocities are unknown, a further independent condition is needed."
      },
      {
        "title": "Coalescence and energy",
        "text": "If bodies stick together, they have a common final velocity v; divide the initial total momentum by the combined mass. Momentum conservation does not imply conservation of kinetic energy. Calculate kinetic energies separately if asked and check the direction of the common velocity. Paper 4 does not require impulse calculations or the coefficient of restitution; the conservation model still assumes negligible external impulse."
      }
    ],
    "formulas": [
      "p=mv (signed in one dimension).",
      "m₁u₁+m₂u₂=m₁v₁+m₂v₂ when external impulse is negligible.",
      "Coalescence: v=(m₁u₁+m₂u₂)/(m₁+m₂).",
      "Kinetic energy = ½mv²; it is not a signed quantity."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "A 3 kg body travels left at 4 m/s. Find its momentum taking right as positive.",
        "steps": [
          "v=−4 m/s.",
          "p=3×(−4)=−12 kg m/s.",
          "Momentum is 12 kg m/s leftwards."
        ]
      },
      {
        "level": "Core",
        "question": "A 2 kg trolley moving right at 9 m/s sticks to a stationary 4 kg trolley. Find common velocity.",
        "steps": [
          "Initial momentum=18 kg m/s.",
          "Final momentum=(2+4)v.",
          "v=3 m/s rightwards."
        ]
      },
      {
        "level": "Core",
        "question": "A 5 kg body moving right at 2 m/s sticks to a 2 kg body moving left at 8 m/s. Find the common velocity.",
        "steps": [
          "Total initial momentum=5×2+2×(−8)=−6 kg m/s.",
          "7v=−6.",
          "v=−6/7 m/s, speed 0.857 m/s to the left."
        ]
      },
      {
        "level": "Core",
        "question": "A 3 kg trolley moves at 6 m/s towards a stationary 2 kg trolley. After impact the first moves at 2 m/s in the original direction. Find the second velocity.",
        "steps": [
          "Take the initial direction as positive.",
          "3×6=3×2+2v.",
          "v=6 m/s in the original direction."
        ]
      },
      {
        "level": "Challenge",
        "question": "A 2 kg trolley at 5 m/s sticks to a 3 kg stationary trolley. Find the common speed and decrease in kinetic energy.",
        "steps": [
          "Momentum: 2×5=5v, so v=2 m/s.",
          "Initial KE=½×2×25=25 J.",
          "Final KE=½×5×4=10 J.",
          "Decrease=15 J; momentum is conserved but KE is not."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "Find momentum of a 0.4 kg ball moving at 15 m/s.",
        "hint": "Use mass times velocity.",
        "answer": "6 kg m/s in the direction of travel."
      },
      {
        "level": "Core",
        "question": "A 4 kg trolley moves right at 3 m/s and sticks to a 2 kg trolley moving left at 6 m/s. Find final velocity.",
        "hint": "Use signed momenta.",
        "answer": "Initial total=12−12=0, so v=0."
      },
      {
        "level": "Challenge",
        "question": "A 2 kg trolley moves at 8 m/s towards a stationary trolley of mass M. They stick and move at 2 m/s. Find M and loss of kinetic energy.",
        "hint": "Equate momentum, then calculate initial and final KE.",
        "answer": "16=2(2+M), so M=6 kg. Initial KE=64 J; final KE=16 J; loss=48 J."
      }
    ],
    "mistakes": [
      "Do not treat speed as signed velocity without defining directions.",
      "Do not assume both bodies stick unless stated.",
      "Do not conserve kinetic energy in a sticking collision.",
      "Do not solve two unknown final velocities from momentum alone."
    ],
    "exam": "Write a before/after table of masses and signed velocities, state the conservation assumption, and give the final direction. For energy-loss questions use the velocities squared and subtract final from initial energy.",
    "application": "Low-speed collisions between laboratory carts illustrate why momentum can remain constant even as energy is converted into deformation, sound and heat. The same idealised method is useful when two components join during a docking experiment."
  },
  "4.4": {
    "notes": [
      {
        "title": "Newton’s laws and mass",
        "text": "The first law describes unchanged velocity when resultant force is zero. The second law for constant mass gives ΣF=ma in a chosen direction. The third law describes paired interactions. Mass measures inertia in kilograms; weight is gravitational force mg in newtons. A particle can move at constant velocity even while individual forces act on it."
      },
      {
        "title": "Vertical and inclined motion",
        "text": "Choose the positive direction before writing equations. In vertical motion with upward positive and no other forces, acceleration is −g. On a slope use parallel and perpendicular components of weight. Friction opposes relative sliding or its tendency, so its direction reverses if motion reverses. When sliding on a rough surface use the specified friction model (typically F=μR in syllabus problems). For a maintained contact with zero normal acceleration, solve R from perpendicular balance first."
      },
      {
        "title": "Connected particles",
        "text": "Draw a separate force diagram for each body. A light inextensible taut string has equal tension throughout over an ideal smooth pulley; connected particles have equal acceleration magnitudes along their constrained paths. Write Newton’s second law separately, then add equations to eliminate tension if useful. A light rigid rod can transmit thrust as well as tension; a string cannot push. Reassess the model if a string slackens or an object reaches a stop."
      },
      {
        "title": "Choosing and checking the model",
        "text": "The acceleration obtained is signed relative to your assumed direction. A negative answer can indicate the opposite acceleration, but check any assumed friction direction against actual or impending motion. A contact force cannot pull surfaces together; if a normal reaction would be negative the assumed contact is invalid. When forces or constraints change, start a new phase with the appropriate initial velocity. Resistive forces other than friction must be given or modelled explicitly."
      }
    ],
    "formulas": [
      "ΣF=ma for constant mass.",
      "W=mg; g=10 m/s² for syllabus questions unless specified.",
      "On an incline: weight components mg sinθ parallel and mg cosθ perpendicular.",
      "Sliding friction magnitude F=μR under the usual syllabus model.",
      "Ideal taut string: common tension and linked acceleration magnitudes."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "A 5 kg block is pulled horizontally by 30 N against a resistance of 10 N. Find acceleration.",
        "steps": [
          "Net force=30−10=20 N.",
          "a=20/5=4 m/s² in direction of pull."
        ]
      },
      {
        "level": "Core",
        "question": "A 3 kg particle is lifted vertically by a string with acceleration 2 m/s² upwards (g=10). Find tension.",
        "steps": [
          "Choose upward positive.",
          "T−30=3×2.",
          "T=36 N."
        ]
      },
      {
        "level": "Core",
        "question": "A 4 kg particle slides down a rough 30° incline with μ=0.2, g=10. Find its acceleration.",
        "steps": [
          "R=40 cos30°=20√3 N.",
          "F=0.2R=4√3 N uphill.",
          "Taking downhill positive: 20−4√3=4a.",
          "a=5−√3≈3.27 m/s² downhill."
        ]
      },
      {
        "level": "Core",
        "question": "Masses 3 kg and 2 kg hang from a light inextensible string over a smooth pulley. Starting from rest, find acceleration and tension (g=10).",
        "steps": [
          "Take the 3 kg mass downwards and 2 kg mass upwards as positive along their paths.",
          "30−T=3a; T−20=2a.",
          "Add: 10=5a, so a=2 m/s².",
          "T=20+2×2=24 N."
        ]
      },
      {
        "level": "Challenge",
        "question": "A 6 kg block on a smooth horizontal table is connected by a taut light string over a smooth pulley to a hanging 4 kg mass. Find acceleration and tension (g=10). If the hanging mass falls 0.8 m from rest before reaching the floor, find the speed just before impact.",
        "steps": [
          "Table block: T=6a. Hanging block: 40−T=4a.",
          "40=10a, hence a=4 m/s² and T=24 N.",
          "Before impact acceleration is constant: v²=2×4×0.8=6.4.",
          "v=√6.4≈2.53 m/s. The constraint changes after impact."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "A 7 kg object accelerates horizontally at 3 m/s² under a 30 N pull. Find the opposing resistance.",
        "hint": "Apply resultant force=ma.",
        "answer": "30−R=21, so resistance=9 N."
      },
      {
        "level": "Core",
        "question": "A 2 kg block moves up a rough 30° slope with μ=0.3. Find acceleration, taking uphill as positive (g=10).",
        "hint": "Both friction and the weight component point downhill.",
        "answer": "R=10√3 N; 2a=−10−3√3; a=−5−1.5√3≈−7.60 m/s²."
      },
      {
        "level": "Challenge",
        "question": "A 5 kg car model tows a 3 kg trailer using a light taut rope. The driving force is 40 N; resistances are 8 N and 4 N respectively. Find acceleration and tension.",
        "hint": "Use whole system then trailer alone.",
        "answer": "a=(40−8−4)/8=3.5 m/s². Trailer: T−4=3×3.5, so T=14.5 N."
      }
    ],
    "mistakes": [
      "Use net force, not the applied force alone.",
      "Friction reverses when relative sliding reverses.",
      "Do not use the combined mass when finding tension from one particle equation.",
      "Do not assume equal accelerations once the string becomes slack.",
      "Avoid substituting 9.81 for g when the question expects 10."
    ],
    "exam": "Draw separate free-body diagrams and indicate acceleration directions. Resolve forces along the chosen axes. In connected systems eliminate tension by adding equations with consistent motion signs. Check that the computed tension and normal reaction are physically possible.",
    "application": "A small powered ground vehicle towing a test payload can be approximated by two connected particles. Separate equations distinguish motor force from rope tension. The model ignores wheel rotation and changing resistances unless they are explicitly included."
  },
  "4.5": {
    "notes": [
      {
        "title": "Work and displacement",
        "text": "Work done by a constant force on a particle is the product of force magnitude, displacement magnitude and cosine of the angle between them. Work is positive when the force has a component in the direction of motion, negative when it opposes motion, and zero when perpendicular. Work is an energy transfer, measured in joules."
      },
      {
        "title": "Kinetic and gravitational potential energy",
        "text": "Kinetic energy is ½mv² and gravitational potential energy relative to a chosen datum is mgh. The change in gravitational potential energy depends only on vertical height difference, not the path length. The net work on a particle equals its change in kinetic energy. If gravity is represented using potential energy, do not also count gravitational work separately. Work by non-gravitational forces equals the change in KE+GPE in this model."
      },
      {
        "title": "Conservation and resistance",
        "text": "If no net non-conservative work is done, mechanical energy is conserved. When a particle moves against constant friction or resistance, its mechanical energy decreases by that force times distance unless another force supplies energy. Energy methods can handle curved smooth paths using height differences without finding the detailed motion; the normal reaction does no work if perpendicular to motion."
      },
      {
        "title": "Power and instantaneous acceleration",
        "text": "Average power is work divided by elapsed time. Instantaneous power from a force parallel to motion is P=Fv. For a vehicle moving at speed v>0 with constant engine power, the instantaneous driving force is P/v. Subtract resistances and any opposing weight component on a slope, then apply ΣF=ma. Constant power generally means variable driving force and acceleration. The P/v model is not valid at zero speed."
      }
    ],
    "formulas": [
      "W=Fd cosθ for a constant force.",
      "KE=½mv²; GPE=mgh.",
      "Net work = ΔKE.",
      "Work by non-gravitational forces = Δ(KE+GPE) for the gravitational particle model.",
      "Average power = W/t; instantaneous P=Fv for force along velocity."
    ],
    "examples": [
      {
        "level": "Foundation",
        "question": "A 40 N force acts at 60° to a displacement of 5 m. Find work done.",
        "steps": [
          "W=40×5×cos60°.",
          "W=100 J."
        ]
      },
      {
        "level": "Core",
        "question": "A 2 kg particle starts from rest and falls 5 m with negligible air resistance (g=10). Find its speed.",
        "steps": [
          "Loss of GPE=2×10×5=100 J.",
          "Gain in KE=½×2×v²=100.",
          "v=10 m/s."
        ]
      },
      {
        "level": "Core",
        "question": "A 4 kg particle moving at 8 m/s travels 6 m on a horizontal surface against constant resistance 10 N. Find final speed.",
        "steps": [
          "Initial KE=½×4×64=128 J.",
          "Work by resistance=−10×6=−60 J.",
          "Final KE=68 J, so 2v²=68.",
          "v=√34≈5.83 m/s."
        ]
      },
      {
        "level": "Core",
        "question": "A machine lifts a 50 kg load vertically at constant speed through 4 m in 8 s (g=10). Find useful average power.",
        "steps": [
          "At constant speed, the gain in KE is zero.",
          "Gain in GPE=50×10×4=2000 J.",
          "Useful average power=2000/8=250 W."
        ]
      },
      {
        "level": "Challenge",
        "question": "A 1000 kg vehicle climbs a slope with sinθ=0.05 at speed 20 m/s. Engine power is 30 kW, resistance 400 N and g=10. Find instantaneous acceleration.",
        "steps": [
          "Convert 30 kW=30 000 W. Driving force=30000/20=1500 N.",
          "Opposing weight component=1000×10×0.05=500 N.",
          "Net force=1500−400−500=600 N.",
          "a=600/1000=0.600 m/s² uphill."
        ]
      }
    ],
    "practice": [
      {
        "level": "Foundation",
        "question": "A 15 N force opposes motion over 8 m. Find its work.",
        "hint": "Angle is 180°.",
        "answer": "W=−15×8=−120 J."
      },
      {
        "level": "Core",
        "question": "A 3 kg particle slides from rest down a smooth track through a vertical height of 1.8 m. Find speed at the bottom (g=10).",
        "hint": "Equate lost GPE and gained KE.",
        "answer": "½×3×v²=3×10×1.8; v=6 m/s."
      },
      {
        "level": "Challenge",
        "question": "A 1200 kg vehicle moves uphill at 15 m/s, sinθ=0.04, with resistance 300 N and engine power 27 kW. Find instantaneous acceleration (g=10).",
        "hint": "Use P/v and subtract resistance and slope weight.",
        "answer": "Driving force=1800 N; weight component=480 N; net=1020 N. a=0.850 m/s² uphill."
      }
    ],
    "mistakes": [
      "Use vertical height for GPE, not slope length.",
      "Do not count gravitational work twice.",
      "Convert kW to W before using P=Fv.",
      "Do not assume constant acceleration at constant engine power.",
      "Do not use P/v at zero speed."
    ],
    "exam": "Choose the system, identify initial and final energy and list all external work contributions with signs. For power questions use instantaneous speed when finding the driving force, then resolve forces. Retain full precision until the final answer.",
    "application": "An electric vehicle travelling uphill needs power to overcome gravity and rolling resistance, as well as to change its kinetic energy. The instantaneous acceleration example quantifies the available driving force at a given speed; real efficiency and speed-dependent losses require a richer model."
  }
};
