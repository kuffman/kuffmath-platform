"""Bounded, original 9709 practice templates. No user expressions are evaluated here.
All returned answers are exact real scalars; worked marking is formative, not official.
"""
from __future__ import annotations

import random
import sympy as sp

TOPICS_BY_MODULE = {
    'alevel_p1_pure': tuple(f'1.{i}' for i in range(1, 9)),
    'alevel_p3_pure': tuple(f'3.{i}' for i in range(1, 10)),
    'alevel_m1_mechanics': tuple(f'4.{i}' for i in range(1, 6)),
    'alevel_s1_stats': tuple(f'5.{i}' for i in range(1, 6)),
}
LABELS = dict(zip(TOPICS_BY_MODULE, ('Pure Mathematics 1', 'Pure Mathematics 3', 'Mechanics', 'Probability & Statistics 1')))
TOPIC_NAMES = dict(zip(sum(TOPICS_BY_MODULE.values(), ()), (
    'Quadratics', 'Functions', 'Coordinate geometry', 'Circular measure', 'Trigonometry', 'Series', 'Differentiation', 'Integration',
    'Algebra', 'Logarithmic and exponential functions', 'Trigonometry', 'Differentiation', 'Integration', 'Numerical solution of equations', 'Vectors', 'Differential equations', 'Complex numbers',
    'Forces and equilibrium', 'Kinematics of motion in a straight line', 'Momentum', 'Newton’s laws of motion', 'Energy, work and power',
    'Representation of data', 'Permutations and combinations', 'Probability', 'Discrete random variables', 'The normal distribution',
)))
LEVELS = {'foundation': 0, 'standard': 1, 'exam': 2, 'challenge': 3}


def make_question(module, topic, difficulty, rng):
    """Build one problem; caller supplies its request-scoped RNG."""
    if topic == 'mixed':
        topic = rng.choice(TOPICS_BY_MODULE[module])
    if topic not in TOPICS_BY_MODULE[module]:
        raise ValueError('topic does not belong to paper')
    level = LEVELS[difficulty]
    # Parameter bands deliberately bounded for exact arithmetic and worker budgets.
    a = rng.randint(2 + level, 5 + 3 * level)
    b = rng.randint(2, 5 + 2 * level)
    c = rng.randint(1, 4 + level)
    x = sp.Symbol('x', real=True)
    R = sp.Rational
    L = sp.latex
    # Every question has a separate method hint, worked intermediate expression and exact answer.
    tag = 'algebra'
    unit = ''
    if topic == '1.1':
        if level < 2:
            h = rng.choice([-1, 1]) * b
            f = sp.expand(a*(x-h)**2-c)
            q = 'Find the minimum value of this quadratic.'
            given = L(f)
            hint = 'Complete the square to locate the vertex.'
            method = L(a*(x-h)**2-c)
            ans = -c
        else:
            q = 'Find the value of k for which the equation has a repeated real root.'
            given = rf'{a}x^2+{2*b}x+k=0'
            hint = 'A repeated root requires a zero discriminant.'
            method = rf'{(2*b)**2}-4({a})k=0'
            ans = R(b*b,a)
    elif topic == '1.2':
        if level < 2:
            q = f'For f(x) = {a}x + {b}, find the exact value of the inverse function at {c}.'
            given = rf'f^{{-1}}({c})'
            hint = 'Set f(x) equal to the required output and solve for x.'
            method = rf'{a}x+{b}={c}'
            ans = R(c-b,a)
        else:
            q = f'Let f(x) = {a}x + {b} and g(x) = x² + {c}. Find the value of f(g({b})).'
            given = rf'(f\circ g)({b})'
            hint = 'Evaluate the inner function first.'
            method = rf'{a}({b}^2+{c})+{b}'
            ans = a*(b*b+c)+b
    elif topic == '1.3':
        tag = 'geometry'
        if level < 2:
            q = f'Find the gradient of the line through (1, {c}) and ({a+1}, {c+b}).'
            given = rf'A(1,{c}),\ B({a+1},{c+b})'
            hint = 'Divide the difference in y by the difference in x.'
            method = rf'\frac{{{c+b}-{c}}}{{{a+1}-1}}'
            ans = R(b,a)
        else:
            q = f'A circle is centred at ({c}, {a}) and passes through ({c+b}, {a+c}). Find the gradient of the tangent there.'
            given = rf'C({c},{a}),\ P({c+b},{a+c})'
            hint = 'The tangent is perpendicular to the radius.'
            method = rf'm_{{CP}}=\frac{{{c}}}{{{b}}},\quad m_{{t}}=-\frac{{{b}}}{{{c}}}'
            ans = -R(b,c)
    elif topic == '1.4':
        tag = 'geometry'
        if level < 2:
            q = f'A circular arc of radius {a} cm subtends an angle π/{b} radians. Find its exact length in cm.'
            given = rf'r={a},\ \theta=\frac{{\pi}}{{{b}}}'
            hint = 'Use arc length = radius × angle in radians.'
            method = rf'{a}\cdot\frac{{\pi}}{{{b}}}'
            ans = a*sp.pi/b
            unit = 'cm'
        else:
            q = f'A rotating sensor sweeps a sector of radius {a} m with arc length {b} m. Find the exact swept area in m².'
            given = rf'r={a},\ s={b}'
            hint = 'First find the angle using s = rθ, then use the sector area formula.'
            method = rf'\frac12({a})^2\frac{{{b}}}{{{a}}}'
            ans = R(a*b,2)
            unit = 'm²'
    elif topic == '1.5':
        tag = 'trigonometry'
        angle = rng.choice([30,45,60,120,135,150])
        if level < 2:
            q = f'Find the exact value of {a} sin({angle}°).'
            given = rf'{a}\sin({angle}^\circ)'
            hint = 'Use a reference angle and the quadrant sign.'
            method = rf'{a}\left({L(sp.sin(sp.pi*angle/180))}\right)'
            ans = a*sp.sin(sp.pi*angle/180)
        else:
            q = f'Given that sin θ = {b}/{a+b} and θ is acute, find the exact value of tan² θ.'
            given = rf'\sin\theta=\frac{{{b}}}{{{a+b}}}'
            hint = 'Use sin²θ + cos²θ = 1, then tan²θ = sin²θ/cos²θ.'
            method = rf'\frac{{{b}^2}}{{({a+b})^2-{b}^2}}'
            ans = R(b*b,(a+b)**2-b*b)
    elif topic == '1.6':
        if level < 2:
            n = 5+level+c
            q = f'An arithmetic progression starts at {a} with common difference {b}. Find the sum of its first {n} terms.'
            given = rf'u_1={a},\ d={b},\ n={n}'
            hint = 'Use the arithmetic-series sum formula.'
            method = rf'\frac{{{n}}}2\left(2({a})+({n}-1){b}\right)'
            ans = R(n,2)*(2*a+(n-1)*b)
        else:
            q = f'A sensor’s successive correction magnitudes form a geometric progression. The first is {a} units and the next is {a}/{b} units. Find the exact total of all corrections.'
            given = rf'a_1={a},\ r=\frac1{{{b}}}'
            hint = 'Check |r| < 1, then use the infinite geometric sum.'
            method = rf'\frac{{{a}}}{{1-1/{b}}}'
            ans = R(a*b,b-1)
    elif topic == '1.7':
        tag = 'differentiation'
        f = a*x**3-b*x+c if level < 2 else (a*x+b)**3+c*x
        q = f'Find the gradient of the curve at x = {c}.'
        given = 'y='+L(f)
        hint = 'Differentiate first, applying the chain rule if necessary, then substitute the given x.'
        derivative = sp.diff(f,x)
        method = rf'\frac{{dy}}{{dx}}={L(derivative)},\quad x={c}'
        ans = derivative.subs(x,c)
    elif topic == '1.8':
        tag = 'integration'
        f = a*x+b if level < 2 else (a*x+b)**2
        q = 'Evaluate the definite integral exactly.'
        given = rf'\int_0^{{{c}}} {L(f)}\,dx'
        hint = 'Find an antiderivative and evaluate upper minus lower limit.'
        F = sp.integrate(f,x)
        method = rf'\left[{L(F)}\right]_0^{{{c}}}'
        ans = F.subs(x,c)-F.subs(x,0)
    elif topic == '3.1':
        if level < 2:
            f=a*x**3-b*x+c
            q=f'Find the remainder when the polynomial is divided by x − {c}.'
            given=L(f)
            hint='Use the remainder theorem: evaluate the polynomial at the root of the divisor.'
            method=rf'P({c})={a}({c})^3-{b}({c})+{c}'
            ans=f.subs(x,c)
        else:
            num=(a+b)*x+2*a+b
            q='Decompose into A/(x+1) + B/(x+2), then give the value of A.'
            given=rf'\frac{{{L(num)}}}{{(x+1)(x+2)}}'
            hint='Multiply through by the denominator and substitute x = −1 into the polynomial identity.'
            method=rf'{L(num)}=A(x+2)+B(x+1),\quad x=-1'
            ans=a
    elif topic == '3.2':
        if level < 2:
            q='Solve for x exactly.'
            given=rf'{a}e^{{{b}x}}={a*c+a}'
            hint='Isolate the exponential and take natural logarithms.'
            method=rf'{b}x=\ln({c+1})'
            ans=sp.log(c+1)/b
        else:
            q=f'A growth model y = kxⁿ passes through (1, {a}) and ({b}, {a*b**c}). Determine n.'
            given=rf'y=kx^n,\quad k={a}'
            hint='Use the first point for k, then take logarithms of the ratio from the second point.'
            method=rf'n=\frac{{\ln({b**c})}}{{\ln({b})}}'
            ans=c
    elif topic == '3.3':
        tag='trigonometry'
        if level < 2:
            q=f'Find the amplitude R in {a} sin θ + {b} cos θ = R sin(θ + α), with R positive.'
            given=rf'{a}\sin\theta+{b}\cos\theta'
            hint='Compare coefficients, square and add.'
            method=rf'R^2={a}^2+{b}^2'
            ans=sp.sqrt(a*a+b*b)
        else:
            q=f'Given tan θ = {b}/{a+b}, find the exact value of tan 2θ.'
            given=rf'\tan\theta=\frac{{{b}}}{{{a+b}}}'
            hint='Use the double-angle identity for tangent; the denominator is nonzero here.'
            method=rf'\frac{{2({b}/{a+b})}}{{1-({b}/{a+b})^2}}'
            t=R(b,a+b); ans=2*t/(1-t*t)
    elif topic == '3.4':
        tag='differentiation'
        if level >= 2 and a*c == b: c += 1
        f=x**a*sp.exp(b*x) if level < 2 else (a*x+b)/(x+c)
        at=0 if level < 2 else b
        # Avoid the zero-derivative triviality in the product branch.
        if level < 2: at=1
        q=f'Find the exact gradient at x = {at}.'
        given='y='+L(f)
        hint='Apply the product or quotient rule before substituting.'
        d=sp.diff(f,x); method=rf'\frac{{dy}}{{dx}}={L(d)},\quad x={at}'
        ans=d.subs(x,at)
    elif topic == '3.5':
        tag='integration'
        if level < 2:
            q='Evaluate exactly using reverse differentiation.'
            given=rf'\int_0^{{{c}}} e^{{{b}x}}\,dx'
            hint='Divide the exponential antiderivative by the coefficient of x.'
            method=rf'\left[\frac{{e^{{{b}x}}}}{{{b}}}\right]_0^{{{c}}}'
            ans=(sp.exp(b*c)-1)/b
        else:
            q='Evaluate exactly using integration by parts.'
            given=rf'\int_0^1 {a}x e^{{{b}x}}\,dx'
            hint='Choose u = x and integrate the exponential factor.'
            F=a*sp.exp(b*x)*(b*x-1)/b**2
            method=rf'\left[{L(F)}\right]_0^1'
            ans=F.subs(x,1)-F.subs(x,0)
    elif topic == '3.6':
        q=f'An iteration is defined by x_(n+1) = (x_n + {a})/{b}. Starting at x₀ = {c}, find x_{level+1} exactly.'
        given=rf'x_0={c},\quad x_{{n+1}}=\frac{{x_n+{a}}}{{{b}}}'
        hint='Substitute each approximation into the iteration to obtain the next; do not round.'
        seq=[R(c)]
        for _ in range(level+1): seq.append((seq[-1]+a)/b)
        method=',\\quad '.join(rf'x_{{{i}}}={L(v)}' for i,v in enumerate(seq[:-1]))+rf',\quad x_{{{level+1}}}=\frac{{{L(seq[-2])}+{a}}}{{{b}}}'
        ans=seq[-1]
    elif topic == '3.7':
        tag='vectors'
        u=sp.Matrix([a,b,c]); v=sp.Matrix([b,-c,a])
        if level < 2:
            q='Calculate the scalar product of these vectors.'
            given=rf'\mathbf u={L(u)},\quad \mathbf v={L(v)}'
            hint='Multiply corresponding components and add.'
            method=rf'{a}({b})+{b}(-{c})+{c}({a})'
            ans=u.dot(v)
        else:
            q='Find the exact cosine of the angle between these nonzero vectors.'
            given=rf'\mathbf u={L(u)},\quad \mathbf v={L(v)}'
            hint='Divide the scalar product by the product of the magnitudes.'
            method=rf'\frac{{{L(u.dot(v))}}}{{\sqrt{{{u.dot(u)}}}\sqrt{{{v.dot(v)}}}}}'
            ans=u.dot(v)/(sp.sqrt(u.dot(u))*sp.sqrt(v.dot(v)))
    elif topic == '3.8':
        tag='integration'
        if level < 2:
            q=f'Solve the initial value problem and give the exact value of y at x = {c}.'
            given=rf'\frac{{dy}}{{dx}}={a}y,\quad y(0)={b}'
            hint='Separate variables, integrate and use the initial condition.'
            method=rf'y={b}e^{{{a}x}},\quad x={c}'
            ans=b*sp.exp(a*c)
        else:
            q=f'A model obeys the following differential equation for y > 0. Find y at x = {c} exactly.'
            given=rf'\frac{{dy}}{{dx}}=-{a}y^2,\quad y(0)={b}'
            hint='Separate y⁻² dy = −a dx, integrate and determine the constant.'
            method=rf'\frac1y={a}x+\frac1{{{b}}},\quad x={c}'
            ans=R(b,a*b*c+1)
    elif topic == '3.9':
        tag='algebra'  # final scalar is real even though the prompt is complex
        if level < 2:
            q='Find the exact modulus of the complex number.'
            given=rf'z={a}+{b}i'
            hint='Use the Pythagorean formula for the modulus.'
            method=rf'\sqrt{{{a}^2+{b}^2}}'
            ans=sp.sqrt(a*a+b*b)
        else:
            q='Find the real part of z₁/z₂ exactly.'
            given=rf'z_1={a}+{b}i,\quad z_2={c}+i'
            hint='Multiply numerator and denominator by the conjugate of z₂.'
            method=rf'\frac{{({a}+{b}i)({c}-i)}}{{{c}^2+1}}'
            ans=R(a*c+b,c*c+1)
    elif topic == '4.1':
        if level < 2:
            q=f'A {a} kg crate rests on a horizontal surface. The coefficient of friction is 1/{b}. With g = 10 m/s², find the limiting friction in N.'
            given=rf'm={a},\quad \mu=1/{b}'
            hint='Use vertical equilibrium for the normal reaction and then F = μR at limiting equilibrium.'
            method=rf'F=\frac1{{{b}}}({a}\cdot10)'
            ans=R(10*a,b)
        else:
            q=f'A {a} kg crate on a rough horizontal surface is in limiting equilibrium under a pull at 60° above horizontal. The friction coefficient is 1/{b}. With g = 10 m/s², find the pull in N exactly.'
            given=rf'm={a},\quad \mu=1/{b},\quad \theta=60^\circ'
            hint='Use R = mg − P sin 60°; substitute into horizontal equilibrium.'
            method=rf'P/2=\frac1{{{b}}}\left({10*a}-P\sqrt3/2\right)'
            ans=20*a/(b+sp.sqrt(3))
        unit='N'
    elif topic == '4.2':
        if level < 2:
            q=f'A cart moves along a straight track at {a} m/s initially and accelerates at {b} m/s² for {c} s. Find displacement in m.'
            given=rf'u={a},\ a={b},\ t={c}'
            hint='Use the constant-acceleration displacement equation.'
            method=rf'{a}({c})+\frac12({b})({c})^2'
            ans=a*c+R(b*c*c,2)
        else:
            q=f'A cart has velocity v(t) = {a}t² + {b}t m/s. Find its displacement over the first {c} seconds in m.'
            given=rf'v={a}t^2+{b}t'
            hint='Integrate velocity with respect to time; this is not constant acceleration.'
            method=rf'\left[\frac{{{a}t^3}}3+\frac{{{b}t^2}}2\right]_0^{{{c}}}'
            ans=R(a*c**3,3)+R(b*c*c,2)
        unit='m'
    elif topic == '4.3':
        v2=0 if level<2 else -c
        q=f'A {a} kg trolley moving at +{b} m/s collides with a {c} kg trolley moving at {v2} m/s. They stick together. With negligible external impulse, find the signed common velocity in m/s.'
        given=rf'm_1={a},\quad m_2={c},\quad u_1={b},\quad u_2={v2}'
        hint='Conserve signed momentum before and after coalescence.'
        method=rf'({a}+{c})v={a}({b})+{c}({v2})'
        ans=R(a*b+c*v2,a+c); unit='m/s'
    elif topic == '4.4':
        if level<2:
            drive=10*a+b+c*b
            q=f'A {a} kg cart is pulled horizontally by {drive} N against {b} N resistance. Find its acceleration in m/s².'
            given=rf'm={a},\quad F={drive},\quad R={b}'
            hint='Use resultant horizontal force = mass × acceleration.'
            method=rf'\frac{{{drive}-{b}}}{{{a}}}'
            ans=R(drive-b,a)
        else:
            heavy=a+b
            q=f'Masses {heavy} kg and {a} kg hang on a light inextensible string over a smooth pulley, released from rest. With g = 10 m/s², find the common acceleration magnitude in m/s².'
            given=rf'm_1={heavy},\quad m_2={a}'
            hint='Write the two Newton equations along the directions of motion and eliminate tension.'
            method=rf'\frac{{10({heavy}-{a})}}{{{heavy}+{a}}}'
            ans=R(10*b,heavy+a)
        unit='m/s²'
    elif topic == '4.5':
        if level<2:
            q=f'A constant force of {a} N acts at 60° to a displacement of {b} m. Find the work done in J.'
            given=rf'F={a},\ d={b},\ \theta=60^\circ'
            hint='Only the force component along the displacement does work.'
            method=rf'{a}({b})\cos60^\circ'
            ans=R(a*b,2); unit='J'
        else:
            q=f'A {a} kg vehicle travels at {b} m/s and its motor delivers {10*a*b} W. Resistance is {c} N, parallel and opposite to motion. Find the instantaneous acceleration in m/s².'
            given=rf'P={10*a*b},\ v={b},\ m={a}'
            hint='Use P = Fv to find the driving force, then apply Newton’s second law.'
            method=rf'\frac{{{10*a*b}/{b}-{c}}}{{{a}}}'
            ans=R(10*a-c,a); unit='m/s²'
    elif topic == '5.1':
        tag='statistics'
        vals=[a,a+b,a+2*b+c,a+3*b]
        mean=R(sum(vals),len(vals))
        if level<2:
            q='Find the exact arithmetic mean of these four observations.'
            given=',\\quad '.join(map(str,vals))
            hint='Divide the sum of the observations by their number.'
            method=rf'\frac{{{sum(vals)}}}4'
            ans=mean
        else:
            q='Find the exact standard deviation of these four observations, using the 9709 descriptive-data convention.'
            given=',\\quad '.join(map(str,vals))
            hint='Calculate the mean, then use the mean of the squares minus the square of the mean and take the square root.'
            method=rf'\sqrt{{\frac{{{sum(v*v for v in vals)}}}4-\left({L(mean)}\right)^2}}'
            ans=sp.sqrt(R(sum(v*v for v in vals),4)-mean**2)
    elif topic == '5.2':
        tag='statistics'; n=a+b+2; k=min(c+1,n-2)
        if level<2:
            q=f'How many unordered groups of {k} can be selected from {n} distinct students?'
            given=rf'n={n},\quad r={k}'
            hint='Order is irrelevant: use combinations rather than permutations.'
            method=rf'\binom{{{n}}}{{{k}}}'
            ans=sp.binomial(n,k)
        else:
            # Keep factorials small enough for the existing expression boundary.
            n=rng.randint(6+level, 9+level)
            together = level == 2
            q=f'{n} distinct students stand in a line. Two specified students must {"stand together" if together else "not stand next to each other"}. How many arrangements are possible?'
            given=rf'n={n}'
            hint='Treat the specified pair as one block, then account for their two internal orders.' + ('' if together else ' Subtract these arrangements from the unrestricted total.')
            method=rf'2({n}-1)!' if together else rf'{n}!-2({n}-1)!'
            ans=2*sp.factorial(n-1) if together else sp.factorial(n)-2*sp.factorial(n-1)
    elif topic == '5.3':
        tag='statistics'; total=a+b
        if level<2:
            q=f'A box contains {a} red and {b} blue counters. Two are chosen without replacement. Find the exact probability that both are red.'
            given=rf'R={a},\quad B={b}'
            hint='Multiply the first-red probability by the conditional second-red probability.'
            method=rf'\frac{{{a}}}{{{total}}}\frac{{{a-1}}}{{{total-1}}}'
            ans=R(a*(a-1),total*(total-1))
        else:
            q=f'A box contains {a} red and {b} blue counters. Two are chosen without replacement. Given that at least one is red, find the exact probability that both are red.'
            given=rf'R={a},\quad B={b}'
            hint='Divide P(both red) by P(at least one red) = 1 − P(both blue).'
            method=rf'\frac{{{a}({a}-1)}}{{{total}({total}-1)-{b}({b}-1)}}'
            ans=R(a*(a-1),total*(total-1)-b*(b-1))
    elif topic == '5.4':
        tag='statistics'; n=min(a+b,16); p=R(1,b); k=min(c,n)
        if level<2:
            q=f'For independent trials with success probability 1/{b}, let X be the number of successes in {n} trials. Find the exact probability of {k} successes.'
            given=rf'X\sim B({n},1/{b})'
            hint='Use the binomial probability formula with the combination factor.'
            method=rf'\binom{{{n}}}{{{k}}}(1/{b})^{{{k}}}(1-1/{b})^{{{n-k}}}'
            ans=sp.binomial(n,k)*p**k*(1-p)**(n-k)
        else:
            q=f'A component passes each independent test with probability 1/{b}. Find the exact probability that its first pass occurs after test {c}.'
            given=rf'X\sim\operatorname{{Geo}}(1/{b})'
            hint='The first c tests must all fail; sum of later geometric probabilities is equivalent.'
            method=rf'(1-1/{b})^{{{c}}}'
            ans=(1-p)**c
    elif topic == '5.5':
        tag='statistics'
        if level<2:
            mu=10*a; sigma=b; v=mu+c
            q=f'A measurement is normally distributed with mean {mu} and standard deviation {sigma}. Find the exact standardised z-score for a measurement of {v}.'
            given=rf'X\sim N({mu},{sigma}^2),\quad x={v}'
            hint='Subtract the mean and divide by the standard deviation, not variance.'
            method=rf'\frac{{{v}-{mu}}}{{{sigma}}}'
            ans=R(v-mu,sigma)
        else:
            # n >= 60 and p in {1/4, 1/3, 1/2}; both expected counts exceed 5.
            n=12*(a+b); p=R(1,rng.choice([2,3,4])); mu=n*p; var=n*p*(1-p); k=int(mu)+c
            q=f'X is binomial with n = {n} and p = {p}. For a normal approximation to P(X ≥ {k}), calculate the exact standardised lower boundary after continuity correction.'
            given=rf'X\sim B({n},{L(p)}),\quad X\geq {k}'
            hint='Check np and n(1−p) exceed 5. Use k−0.5, mean np and standard deviation √(np(1−p)).'
            method=rf'\frac{{{k}-1/2-{L(mu)}}}{{\sqrt{{{L(var)}}}}}'
            ans=(k-R(1,2)-mu)/sp.sqrt(var)
    else:
        raise ValueError('unknown topic')
    ans=sp.simplify(ans)
    if ans.is_real is not True or ans.is_finite is not True or ans.free_symbols:
        raise ValueError('non-finite or non-scalar generated answer')
    target=L(ans)
    # The worked scheme is original and indicative. No claims of official marking.
    return dict(
        problem_id=f'kmt9709-{topic}-{rng.randint(0,999999999):09d}',
        module_id=module, module_label=f'Cambridge 9709 • {LABELS[module]}',
        title=f'{topic} {TOPIC_NAMES[topic]}', prompt_text=q + (' Give a numerical expression without units in the answer box; record units in your written working.' if unit else ' Give an exact value.'),
        prompt_latex=given, initial_work_latex=given, target_latex=target,
        topic_tag=tag, hint_latex=r"\text{See the method hint.}", hint_text=hint,
        syllabus_topic_id=topic, practice_difficulty=difficulty, answer_unit=unit,
        mark_scheme=[
            dict(step_index=1,mark_code='M1',marks=1,criterion=hint,working_latex=method),
            dict(step_index=2,mark_code='A1',marks=1,criterion='Evaluate the expression or solve the displayed relation accurately; give the exact answer.' + (f' Include {unit} in written working.' if unit else ''),working_latex=target),
        ],
    )


PAPER_SPECS = {
    '1': {'module_id': 'alevel_p1_pure', 'label': 'Pure Mathematics 1', 'topics': 8, 'count': 10, 'minutes': 110, 'official_marks': 75},
    '3': {'module_id': 'alevel_p3_pure', 'label': 'Pure Mathematics 3', 'topics': 9, 'count': 10, 'minutes': 110, 'official_marks': 75},
    '4': {'module_id': 'alevel_m1_mechanics', 'label': 'Mechanics', 'topics': 5, 'count': 6, 'minutes': 75, 'official_marks': 50},
    '5': {'module_id': 'alevel_s1_stats', 'label': 'Probability & Statistics 1', 'topics': 5, 'count': 6, 'minutes': 75, 'official_marks': 50},
}
_MODULE_TO_PAPER = {spec['module_id']: pid for pid, spec in PAPER_SPECS.items()}


def build_cambridge_paper(paper_id: str = '1', *, seed: int = 9709, difficulty: str = 'exam') -> dict:
    """Deterministically assemble a full-coverage Cambridge 9709 practice paper."""
    pid = _MODULE_TO_PAPER.get(str(paper_id), str(paper_id))
    if pid not in PAPER_SPECS:
        raise ValueError(f'Unsupported Cambridge 9709 paper_id: {paper_id!r}')
    if difficulty not in LEVELS:
        raise ValueError(f'Unsupported difficulty: {difficulty!r}')

    spec = PAPER_SPECS[pid]
    module_id = spec['module_id']
    rng = random.Random(seed)
    principal_topics = list(TOPICS_BY_MODULE[module_id])
    extra_pool = list(principal_topics)
    rng.shuffle(extra_pool)
    plan = list(principal_topics) + extra_pool[: spec['count'] - len(principal_topics)]
    rng.shuffle(plan)

    questions = []
    seen_prompts: set[tuple[str, str]] = set()
    for topic in plan:
        item = None
        for _ in range(16):
            candidate = make_question(module_id, topic, difficulty, rng)
            key = (candidate['prompt_text'], candidate['prompt_latex'])
            if key not in seen_prompts:
                item = candidate
                seen_prompts.add(key)
                break
        if item is None:
            raise RuntimeError(f'Could not generate unique question for {module_id} topic {topic}')
        item['total_marks'] = sum(step['marks'] for step in item['mark_scheme'])
        questions.append(item)

    return {
        'paper_id': pid,
        'module_id': module_id,
        'label': spec['label'],
        'seed': seed,
        'difficulty': difficulty,
        'minutes': spec['minutes'],
        'official_marks': spec['official_marks'],
        'question_count': len(questions),
        'total_marks': sum(q['total_marks'] for q in questions),
        'topics_covered': sorted({q['syllabus_topic_id'] for q in questions}),
        'questions': questions,
    }


def build_paper1(seed: int = 9709, difficulty: str = 'exam') -> dict:
    """Convenience deterministic builder for Cambridge 9709 Paper 1 (Pure Mathematics 1)."""
    return build_cambridge_paper('1', seed=seed, difficulty=difficulty)
