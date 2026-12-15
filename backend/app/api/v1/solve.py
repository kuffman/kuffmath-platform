from __future__ import annotations

import hashlib
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field
import sympy as sp
from sympy.integrals.manualintegrate import integral_steps

from app.cas.parser import MathParseError, safe_parse_latex
from app.cas.equivalence import _domain, Unsupported, Undefined


def _latex(value):
    """Cambridge natural-log notation, preserving the symbolic expression."""
    return sp.latex(value, ln_notation=True)


def _domain_text(domain):
    """Readable interval/finite set text; complex sets are shown in math steps."""
    if domain == sp.S.Reals: return "all real numbers"
    if domain == sp.S.Complexes: return "all complex numbers"
    if isinstance(domain, sp.Interval):
        def endpoint(v):
            return "−∞" if v == -sp.oo else "∞" if v == sp.oo else str(v)
        return ("(" if domain.left_open else "[") + endpoint(domain.start) + ", " + endpoint(domain.end) + (")" if domain.right_open else "]")
    if isinstance(domain, sp.Union) and all(isinstance(v, sp.Interval) for v in domain.args):
        return " ∪ ".join(_domain_text(v) for v in domain.args)
    return "see mathematical domain in the working"


def _small_expr(expr):
    return sp.count_ops(expr) <= 60 and all(
        not n.exp.is_number or (n.exp.is_Rational and abs(n.exp) <= 12)
        for n in sp.preorder_traversal(expr) if n.is_Pow)


def _same_expression(a, b):
    return sp.simplify(a-b).is_zero is True


def _derivative_teaching(expr, x, expected, allowed):
    """Bounded rule tree. Publish only after every rule matches exact differentiation.

    This adds teaching, not a new solver. The caller retains its existing domain
    check; unknown functions or unsupported subexpressions produce no extra trace.
    """
    if not _small_expr(expr) or expr.free_symbols - {x} or x.name in ("u", "v"):
        return []
    records = []
    v = _latex(x)
    def emit(label, explanation, formula):
        if len(records) >= 28:
            raise Unsupported
        records.append((label, explanation, formula))
    def dformula(a, b):
        return rf"\frac{{d}}{{d{v}}}\left[{_latex(a)}\right]={_latex(b)}"
    def rec(z, depth=0):
        if depth > 7: raise Unsupported
        def child(t): return rec(t, depth+1)
        if not z.has(x):
            result = sp.S.Zero
            emit("Constant rule", "A constant has derivative zero.", dformula(z,result))
        elif z == x:
            result = sp.S.One
            emit("Basic derivative", "The derivative of the independent variable is one.", dformula(z,result))
        elif z.is_Add:
            parts = [child(t) for t in z.args]
            result = sp.Add(*parts)
            emit("Sum rule", "Differentiate each term and add the derivatives.", dformula(z,result))
        else:
            numerator, denominator = sp.fraction(z)
            if denominator.has(x) and numerator.has(x) and z.is_Mul:
                u,w = numerator,denominator
                emit("Quotient rule", "Let u be the numerator and v the denominator; v must be nonzero.", rf"u={_latex(u)},\quad v={_latex(w)},\qquad (u/v)'=\frac{{u'v-uv'}}{{v^2}}")
                du,dw = child(u),child(w)
                result = (du*w-u*dw)/w**2
                emit("Quotient substitution", "Substitute both derivatives into the quotient rule. Keep the denominator squared and the subtraction in this order.", rf"\frac{{({_latex(du)})({_latex(w)})-({_latex(u)})({_latex(dw)})}}{{\left({_latex(w)}\right)^2}}={_latex(result)}")
            elif z.is_Mul:
                const, factors = z.as_independent(x, as_Add=False)
                if const != 1:
                    result = const*child(factors)
                    emit("Constant multiple rule", "Keep the constant multiplier and differentiate the variable factor.", dformula(z,result))
                else:
                    u,w=z.args[0],sp.Mul(*z.args[1:])
                    emit("Product rule", "Split the product into two functions. Differentiate each in turn; do not multiply their derivatives.", rf"u={_latex(u)},\quad v={_latex(w)},\qquad (uv)'=u'v+uv'")
                    du,dw=child(u),child(w)
                    result=du*w+u*dw
                    emit("Product substitution", "Substitute the two derivatives into the product rule.", rf"({_latex(du)})({_latex(w)})+({_latex(u)})({_latex(dw)})={_latex(result)}")
            elif z.is_Pow and z.exp.is_Rational:
                u,n=z.base,z.exp
                du=sp.S.One if u==x else child(u)
                result=n*u**(n-1)*du
                if u==x:
                    emit("Power rule", "Multiply by the exponent and reduce the exponent by one.", dformula(z,result))
                else:
                    emit("Chain rule — power", "Differentiate the outer power and multiply by the inner derivative; do not omit the inner factor.", rf"u={_latex(u)},\quad u'={_latex(du)},\quad \frac{{d}}{{d{v}}}(u^{{{_latex(n)}}})={_latex(n)}u^{{{_latex(n-1)}}}u'={_latex(result)}")
            elif z.func in (sp.sin,sp.cos,sp.exp,sp.log) and len(z.args)==1:
                u=z.args[0]
                du=sp.S.One if u==x else child(u)
                outer={sp.sin:lambda a:sp.cos(a),sp.cos:lambda a:-sp.sin(a),sp.exp:lambda a:sp.exp(a),sp.log:lambda a:1/a}[z.func](u)
                result=outer*du
                emit("Chain rule" if u!=x else "Standard derivative", "Differentiate the outer function and multiply by the derivative of its argument (radians for trigonometric functions).", rf"u={_latex(u)},\quad u'={_latex(du)},\quad \frac{{d}}{{d{v}}}\left[{_latex(z)}\right]=\left({_latex(outer)}\right)\left({_latex(du)}\right)={_latex(result)}")
            else:
                raise Unsupported
        if not _same_expression(result,sp.diff(z,x)):
            raise Unsupported
        if allowed.is_subset(_domain(result,x,sp.S.Reals,{})) is not True:
            raise Unsupported
        return result
    try:
        obtained=rec(expr)
        if not _same_expression(obtained,expected): return []
        if not any(label.startswith(("Product rule","Quotient rule","Chain rule")) for label,_,_ in records): return []
        return records
    except (Unsupported, Undefined, ValueError, TypeError, ArithmeticError, NotImplementedError, sp.PolynomialError):
        return []


def _tangent_domain(angle,x):
    m,b=sp.Poly(angle,x).all_coeffs()
    k=sp.Symbol("k" if x.name!="k" else "n",integer=True)
    return sp.Complement(sp.S.Reals,sp.ImageSet(sp.Lambda(k,sp.simplify((sp.pi/2+k*sp.pi-b)/m)),sp.S.Integers))


def _simple_tangent_original(original,x,substitutions):
    """Certify a narrow raw tangent tree when generic domain emptiness is undecidable.
    Only affine tangent arguments and arithmetic with no variable denominators.
    No cancellation or other singularity may be hidden in the original tree.
    """
    atoms=original.atoms(sp.tan)
    if len(atoms)!=1: return None
    t=next(iter(atoms)).args[0].xreplace(substitutions)
    if t.free_symbols-{x}: return None
    try:
        poly=sp.Poly(t,x)
        if poly.degree()!=1 or not poly.LC().is_Rational or not poly.TC().is_real: return None
    except (sp.PolynomialError,TypeError,ValueError): return None
    for node in sp.preorder_traversal(original):
        if isinstance(node,(sp.Equality,sp.Add,sp.Mul,sp.Rational)) or node==sp.pi: continue
        if isinstance(node,sp.Symbol) and node.xreplace(substitutions) in (x,sp.pi): continue
        if node.func==sp.tan: continue
        if node.is_Pow and node.exp.is_Integer and (node.exp>0 or (node.exp<0 and node.base.is_Rational and node.base!=0)): continue
        return None
    return _tangent_domain(t,x)


def _sine_over_tangent_certificate(original, x, substitutions):
    """Exact real sin(t)/tan(t) on its ORIGINAL domain, for affine t only.

    Inspect the unreduced tree: do not match after cancellation, or accept an
    angle with hidden singularities. The excluded angles are k*pi/2, and the
    complement is nonempty because a nonconstant affine map is onto R.
    """
    if not original.is_Mul or len(original.args) != 2 or not _small_expr(original):
        return None
    numerator = next((a for a in original.args if a.func == sp.sin), None)
    reciprocal = next((a for a in original.args if a.is_Pow and a.exp == -1 and a.base.func == sp.tan), None)
    if numerator is None or reciprocal is None or numerator.args[0] != reciprocal.base.args[0]:
        return None
    raw_angle = numerator.args[0]
    try:
        if _domain(raw_angle, x, sp.S.Reals, substitutions) != sp.S.Reals:
            return None
        angle = raw_angle.xreplace(substitutions)
        if angle.free_symbols != {x}:
            return None
        poly = sp.Poly(angle, x)
        if poly.degree() != 1:
            return None
        m, b = poly.all_coeffs()
        if not m.is_Rational or not m or not b.is_real or not b.is_finite or b.free_symbols:
            return None
        k = sp.Symbol('k' if x.name != 'k' else 'n', integer=True)
        excluded = sp.ImageSet(sp.Lambda(k, sp.simplify((k*sp.pi/2-b)/m)), sp.S.Integers)
        allowed = sp.Complement(sp.S.Reals, excluded)
        result = sp.cos(angle)
        if _domain(result, x, sp.S.Reals, {}) != sp.S.Reals:
            return None
        if sp.trigsimp(sp.sin(angle)/sp.tan(angle)-result) != 0:
            return None
        return angle, allowed, result
    except (Unsupported, Undefined, ValueError, TypeError, ArithmeticError, NotImplementedError, sp.PolynomialError):
        return None


def _trig_equation_teaching(residual, x, allowed, bounds=None):
    """Exact real affine-angle families, not a numerical root search.

    Return None for unsupported structures; a bounded caller must refuse rather
    than silently solve on the whole line. The only non-full domain permitted
    is precisely the pole exclusion of the tangent being solved.
    """
    if x.name=="k" or not _small_expr(residual) or residual.free_symbols - {x}:
        return None
    atoms = residual.atoms(sp.sin, sp.cos, sp.tan)
    if not atoms or len(atoms)>2 or len({a.args[0] for a in atoms})!=1:
        return None
    t=next(iter(atoms)).args[0]
    try:
        p=sp.Poly(t,x)
        if p.degree()!=1: return None
        m,b=p.all_coeffs()
        if not m.is_Rational or not b.is_real or not b.is_finite or b.free_symbols: return None
        if abs(m)>100 or abs(m)<sp.Rational(1,100): return None
        # Replace trig atoms by independent dummy variables; require a linear identity.
        u,v,w=sp.symbols('_s _c _t')
        a,c,d,q=(sp.S.Zero,)*4
        polynomial=sp.Poly(residual.xreplace({sp.sin(t):u,sp.cos(t):v,sp.tan(t):w}),u,v,w)
        if polynomial.total_degree()>1: return None
        a,c,d,q=[polynomial.coeff_monomial(term) for term in (u,v,w,1)]
        if not all(z.is_Rational for z in (a,c,d,q)): return None
        if not any((a,c,d)) or (d and (a or c)): return None
        if d:
            if allowed != _tangent_domain(t,x): return None
        elif allowed!=sp.S.Reals: return None
        # This structural check is exact, including the constant term.
        if sp.expand(residual-(a*sp.sin(t)+c*sp.cos(t)+d*sp.tan(t)+q))!=0: return None
        records=[]
        def emit(label,note,formula): records.append((label,note,formula))
        L=_latex; k=sp.Symbol('k' if x.name!='k' else 'n',integer=True)
        emit('Angle convention','Trigonometric input and interval bounds use radians. To convert a degree angle to radians, multiply by π/180.',r'180^\circ=\pi\ \mathrm{rad}')
        emit('Identify the angle','Solve first for the complete angle, then undo its scale and shift.',rf'\theta={L(t)}')
        target=-q; shift=sp.S.Zero
        if d:
            h=target/d; period=sp.pi; bases=[sp.atan(h)]
            emit('Isolate tangent','Tangent is one-to-one on its principal interval; its period is π. Exclude its poles.',rf'\tan\theta={L(h)},\quad \theta\ne\frac{{\pi}}{{2}}+k\pi')
            emit('Principal angle','Use inverse tangent to find the principal angle.',rf'\theta_0=\tan^{{-1}}\left({L(h)}\right)={L(bases[0])}')
        else:
            period=2*sp.pi
            if a and c:
                radius=sp.sqrt(a*a+c*c); shift=sp.atan2(c,a)
                emit('Auxiliary-angle amplitude','Match coefficients after expanding sin(θ+α); choose the positive amplitude.',rf'R=\sqrt{{({L(a)})^2+({L(c)})^2}}={L(radius)}')
                emit('Auxiliary-angle phase','Use both sine and cosine of the phase to select its correct quadrant (not arctangent alone).',rf'\cos\alpha={L(a/radius)},\quad\sin\alpha={L(c/radius)},\quad\alpha={L(shift)}')
                emit('Compound-angle identity','Expand the shifted sine to recover the original two terms.',rf'{L(a)}\sin\theta+({L(c)})\cos\theta={L(radius)}\sin(\theta+\alpha)')
                if sp.simplify(radius*sp.cos(shift)-a)!=0 or sp.simplify(radius*sp.sin(shift)-c)!=0: return None
                h=target/radius; kind='sin'
            elif a: h=target/a; kind='sin'
            else: h=target/c; kind='cos'
            angle=r'\theta+\alpha' if a and c else r'\theta'
            emit('Isolate trigonometric function','Divide by the nonzero amplitude or coefficient. Sine and cosine have range [−1, 1].',rf'\{kind}({angle})={L(h)}')
            if (abs(h)>1)==sp.S.true:
                emit('Range check','The required value lies outside the real range; no real angle exists.',rf'\left|{L(h)}\right|>1\ \Longrightarrow\ \varnothing')
                return sp.S.EmptySet,records
            if (abs(h)<=1)!=sp.S.true: return None
            if kind=='sin':
                principal=sp.asin(h); bases=[principal,sp.pi-principal]
                note='Sine repeats at the supplementary angle; include both families unless they coincide.'
                formula=rf'\beta=\sin^{{-1}}\left({L(h)}\right)={L(principal)},\quad \beta,\ \pi-\beta'
            else:
                principal=sp.acos(h); bases=[principal,-principal]
                note='Cosine is even; use both positive and negative principal angles unless the families coincide.'
                formula=rf'\beta=\cos^{{-1}}\left({L(h)}\right)={L(principal)},\quad \beta,\ -\beta'
            emit('Principal and related angles',note,formula)
        # The period and inverse-function branches exhaust all real solutions.
        # A positive x-period works even when the affine slope is negative.
        stride=sp.simplify(period/abs(m)); offsets=[]
        for base in bases:
            offset=sp.simplify((base-shift-b)/m)
            if not any(sp.simplify((offset-prior)/stride).is_integer is True for prior in offsets): offsets.append(offset)
        general=[offset+k*stride for offset in offsets]
        formula=r',\quad '.join(rf'{L(x)}={L(z)}' for z in general)+r',\quad k\in\mathbb{Z}'
        emit('General solutions and periodicity','Include every inverse-function branch and all integer periods, then undo the angle scale and shift.',formula)
        if bounds is None:
            roots=sp.Union(*(sp.ImageSet(sp.Lambda(k,z),sp.S.Integers) for z in general))
            return roots,records
        lo,hi=bounds; found=[]; ranges=[]
        for offset in offsets:
            first=sp.ceiling((lo-offset)/stride); last=sp.floor((hi-offset)/stride)
            if not (first.is_Integer and last.is_Integer): raise Unsupported
            if last-first>200: raise Unsupported
            ranges.append(rf'{L(first)}\le k\le {L(last)}' if first<=last else r'\text{no integers}')
            for n in range(int(first),int(last)+1):
                root=sp.simplify(offset+n*stride)
                if (lo<=root)!=sp.S.true or (root<=hi)!=sp.S.true: raise Unsupported
                if d:
                    if sp.simplify(sp.cos(t.subs(x,root))).is_zero is not False: raise Unsupported
                elif allowed.contains(root)!=sp.S.true: raise Unsupported
                # Verify candidate via the exact angle equations, with trig simplification.
                if sp.trigsimp(sp.simplify(residual.subs(x,root))).is_zero is not True: raise Unsupported
                if root not in found:found.append(root)
        emit('Restrict to the closed interval','For each family, solve the interval inequalities for integer k; include endpoints exactly and deduplicate.',rf'{L(lo)}\le {L(x)}\le {L(hi)},\quad '+r';\quad '.join(ranges))
        return sp.FiniteSet(*found),records
    except (sp.PolynomialError,TypeError,ValueError,ArithmeticError):
        return None


def _trig_identity_teaching(expr,x,allowed):
    """Optional checked identity rewrites; never change the original domain."""
    if not _small_expr(expr) or expr.free_symbols-{x} or not expr.has(sp.sin,sp.cos): return []
    L=_latex; records=[]
    # Bound trig expansion before asking SymPy to expand integer multiples.
    if any(abs(n)>12 for a in expr.atoms(sp.sin,sp.cos) for n in a.args[0].atoms(sp.Integer)):
        return []
    # Expand only when the actual expression includes a compound/double angle.
    for atom in sorted(expr.atoms(sp.sin,sp.cos),key=sp.default_sort_key):
        arg=atom.args[0]
        if arg.is_Add:
            a=arg.args[0]; b=sp.Add(*arg.args[1:]); expanded=sp.expand_trig(atom)
            label='Compound-angle identity'
            formula=(r'\sin(A+B)=\sin A\cos B+\cos A\sin B' if atom.func==sp.sin else r'\cos(A+B)=\cos A\cos B-\sin A\sin B')
        elif arg.is_Mul and arg.as_coeff_Mul()[0]==2:
            expanded=sp.expand_trig(atom); label='Double-angle identity'
            formula=(r'\sin(2A)=2\sin A\cos A' if atom.func==sp.sin else r'\cos(2A)=2\cos^2 A-1')
        else: continue
        if expanded==atom or not _small_expr(expanded): continue
        if sp.trigsimp(expanded-atom)!=0: continue
        if allowed.is_subset(_domain(expanded,x,sp.S.Reals,{})) is not True: continue
        records.append((label,'Use this exact identity in radians; original restrictions still apply.',formula+rf',\quad {L(atom)}={L(expanded)}'))
        if len(records)>=4:break
    return records


def _complex_number_teaching(original, substitutions, result):
    """Exact finite rational Cartesian results only, after original-domain checks.

    No parser extensions, new operations, or relaxed domain acceptance. The
    diagram is approximate; all derivation identities use exact arithmetic.
    """
    # In explicit Complex mode, real constants are valid complex points too.
    # Exact rational Cartesian coordinates and equivalence checks still apply.
    if not _small_expr(original) or original.free_symbols - {sp.Symbol('i'),sp.Symbol('pi'),sp.Symbol('e')}:
        return [],None
    if result.free_symbols or result.has(sp.Float,sp.nan,sp.zoo,sp.oo,-sp.oo):
        return [],None
    try:
        def parts(value):
            if value.free_symbols: return None
            a,b=map(sp.simplify,value.as_real_imag())
            if not all(t.is_Rational and abs(t.p)<=10**8 and t.q<=10**8 for t in (a,b)):
                return None
            return a,b
        def show(value):return _latex(sp.expand(value))
        def par(value):return r"\left("+show(value)+r"\right)"
        coords=parts(result)
        if coords is None:return [],None
        a,b=coords;z=a+sp.I*b
        if not _same_expression(result,z) or not _same_expression(original.xreplace(substitutions),z):return [],None
        records=[]
        def add(label,note,tex): records.append((label,note,tex))
        # Use the unreduced tree: a simplified result must not erase how division worked.
        reciprocal=[t for t in sp.Mul.make_args(original) if t.is_Pow and t.exp==-1]
        if len(reciprocal)==1:
            rec=reciprocal[0]
            numerator=sp.Mul(*(t for t in sp.Mul.make_args(original) if t is not rec)).xreplace(substitutions)
            denominator=rec.base.xreplace(substitutions)
            n,d=parts(numerator),parts(denominator)
            if n is not None and d is not None:
                c,e=d;den=c*c+e*e;conj=c-sp.I*e
                if den!=0 and _same_expression(denominator*conj,den) and _same_expression(numerator*conj/den,z):
                    add('Conjugate of the denominator','Change the sign of the imaginary part; the product with its conjugate is real and positive.',rf"\overline{{{par(denominator)}}}={show(conj)},\quad {par(denominator)}{par(conj)}={show(den)}")
                    add('Rationalize the denominator','Multiply numerator and denominator by the same nonzero conjugate.',rf"\frac{{{show(numerator)}}}{{{show(denominator)}}}=\frac{{{par(numerator)}{par(conj)}}}{{{par(denominator)}{par(conj)}}}=\frac{{{show(sp.expand(numerator*conj))}}}{{{show(den)}}}={show(z)}")
        if not records and original.is_Add:
            values=[t.xreplace(substitutions) for t in original.args]
            pp=[parts(v) for v in values]
            if all(p is not None for p in pp):
                re_sum='+'.join(par(p[0]) for p in pp); im_sum='+'.join(par(p[1]) for p in pp)
                if sum(p[0] for p in pp)==a and sum(p[1] for p in pp)==b:
                    add('Collect real and imaginary parts','Add or subtract real parts separately from imaginary parts.',rf"{re_sum}+\left({im_sum}\right)i={show(z)}")
        if not records and original.is_Mul and len(original.args)==2:
            p,q=[parts(t.xreplace(substitutions)) for t in original.args]
            if p is not None and q is not None:
                c,d=p;e,f=q
                if c*e-d*f==a and c*f+d*e==b:
                    add('Multiply complex numbers','Expand the brackets and use i² = −1.',rf"(ac-bd)+(ad+bc)i\quad\text{{for }}(a+bi)(c+di),\quad {par(c*e)}-{par(d*f)}+\left({par(c*f)}+{par(d*e)}\right)i={show(z)}")
        add('Cartesian form','Use i² = −1 and collect the real and imaginary components.',rf"z={show(z)},\quad \operatorname{{Re}}z={show(a)},\quad \operatorname{{Im}}z={show(b)}")
        conj=a-sp.I*b;r=sp.sqrt(a*a+b*b)
        add('Complex conjugate','Reflect the point across the real axis; the imaginary component changes sign.',rf"\overline z={show(conj)},\quad z\overline z={show(a*a+b*b)}")
        add('Modulus','The modulus is the nonnegative distance from the origin in the Argand plane.',rf"|z|=\sqrt{{({show(a)})^2+({show(b)})^2}}={show(r)}")
        if r==0:
            add('Argument of zero','Zero is at the origin; its argument is undefined. No unique polar angle exists.',r"\arg(0)\text{ is undefined}")
        else:
            theta=sp.atan2(b,a)
            if theta.is_real is not True or not _same_expression(r*sp.cos(theta),a) or not _same_expression(r*sp.sin(theta),b):return [],None
            location=('quadrant I' if a>0 and b>0 else 'quadrant II' if a<0 and b>0 else 'quadrant III' if a<0 and b<0 else 'quadrant IV' if a>0 and b<0 else 'positive real axis' if a>0 else 'negative real axis' if a<0 else 'positive imaginary axis' if b>0 else 'negative imaginary axis')
            formula=sp.latex(theta,inv_trig_style='power',ln_notation=True)
            add('Principal argument',f'Location: {location}. Use both signs to choose the quadrant; principal arguments are in (−π, π], in radians.',rf"\theta=\arg z=\operatorname{{atan2}}({show(b)},{show(a)})={formula}\approx {float(theta):.6g}\ \mathrm{{rad}}")
            add('Polar and exponential forms','The same point is represented by modulus and principal argument. Other arguments differ by integer multiples of 2π.',rf"z=r(\cos\theta+i\sin\theta)=re^{{i\theta}},\quad r={show(r)},\quad\theta={formula}")
            add('Verify the polar components','Recover the Cartesian coordinates from the polar form exactly.',rf"r\cos\theta={show(a)},\quad r\sin\theta={show(b)}")
        return records,(float(a),float(b))
    except (Unsupported,Undefined,NotImplementedError,ValueError,TypeError,ArithmeticError):return [],None


def _complex_quadratic_teaching(residual,x,roots):
    """Conjugacy only for a real rational quadratic and two verified nonreal roots."""
    if not _small_expr(residual) or not isinstance(roots,sp.FiniteSet) or len(roots)!=2 or not residual.is_polynomial(x):return []
    try:
        p=sp.Poly(residual,x)
        if p.degree()!=2 or not all(c.is_Rational for c in p.all_coeffs()):return []
        a,b,c=p.all_coeffs();delta=b*b-4*a*c
        if delta>=0:return []
        z1,z2=sorted(roots,key=sp.default_sort_key)
        if not _same_expression(sp.conjugate(z1),z2) or not all(_same_expression(residual.subs(x,z),sp.S.Zero) for z in roots):return []
        if not _same_expression(z1+z2,-b/a) or not _same_expression(z1*z2,c/a):return []
        return [('Complex square root','For a negative real discriminant, introduce i with i² = −1.',rf"\sqrt{{{_latex(delta)}}}=i\sqrt{{{_latex(-delta)}}}"),
                ('Conjugate roots','A real-coefficient quadratic with two nonreal roots has a conjugate pair.',rf"{_latex(x)}={_latex(z1)}\quad\text{{or}}\quad {_latex(x)}={_latex(z2)},\quad\overline{{{_latex(z1)}}}={_latex(z2)}"),
                ('Check sum and product','Vieta’s relations provide an additional exact check.',rf"z_1+z_2={_latex(-b/a)},\quad z_1z_2={_latex(c/a)}")]
    except (Unsupported,Undefined,NotImplementedError,ValueError,TypeError,ArithmeticError,sp.PolynomialError):return []


def _quadratic_teaching(expr,x,universe):
    """Explain exact rational-coefficient quadratics; avoid guessed factors."""
    if not _small_expr(expr) or not expr.is_polynomial(x) or x.name in ("a","b","c","m","n"): return []
    try:
        p=sp.Poly(expr,x)
        if p.degree()!=2: return []
        a,b,c=p.all_coeffs()
        if not all(t.is_Rational and abs(t.p)<=10**6 and t.q<=10**6 for t in (a,b,c)): return []
        disc=b*b-4*a*c
        disc_note = "Positive: two distinct real roots." if disc>0 else "Zero: one repeated real root." if disc==0 else "Negative: no real roots (two complex conjugate roots)."
        out=[("Discriminant", "For ax²+bx+c=0, compute the discriminant. " + disc_note, rf"\Delta=b^2-4ac=({_latex(b)})^2-4({_latex(a)})({_latex(c)})={_latex(disc)}")]
        if disc<0 and universe==sp.S.Reals:
            out.append(("No real roots", "The discriminant is negative; the quadratic has no real roots.",r"\Delta<0"))
            return out
        rad=sp.sqrt(disc)
        m,n=(b+rad)/2,(b-rad)/2
        if all(t.is_Integer for t in (a,b,c,m,n)) and m!=0 and n!=0 and m+n==b and m*n==a*c:
            g=sp.gcd(a,m); h=a/g; j=m/g; k=n/h
            common=h*x+j
            if k.is_Integer and _same_expression(g*x*common+k*common,expr):
                out.extend([
                    ("Split the middle term", "List integer factor pairs of ac and choose the pair whose sum is b. Replace the middle term by mx+nx.", rf"m={_latex(m)},\quad n={_latex(n)},\quad m+n={_latex(b)},\quad mn={_latex(a*c)}"),
                    ("Rewrite the quadratic", "The two middle terms add to the original middle term.", rf"{_latex(a*x*x)}+\left({_latex(m*x)}\right)+\left({_latex(n*x)}\right)+\left({_latex(c)}\right)=0"),
                    ("Factor by grouping", "Extract the common factor from each pair of terms.", rf"({_latex(g*x)})({_latex(common)})+({_latex(k)})({_latex(common)})=0"),
                    ("Zero-product rule", "A product is zero exactly when at least one factor is zero.", rf"({_latex(g*x+k)})({_latex(common)})=0\quad\Longrightarrow\quad {_latex(g*x+k)}=0\ \text{{or}}\ {_latex(common)}=0"),
                ])
                return out
        roots=[(-b+rad)/(2*a),(-b-rad)/(2*a)]
        if all(_same_expression(expr.subs(x,r),sp.S.Zero) for r in roots):
            out.append(("Quadratic formula", "Use the quadratic formula (the repeated root is counted once when the discriminant is zero).",rf"{_latex(x)}=\frac{{-b\pm\sqrt{{\Delta}}}}{{2a}}=\frac{{-({_latex(b)})\pm\sqrt{{{_latex(disc)}}}}}{{2({_latex(a)})}}"))
        return out
    except (Unsupported, Undefined, ValueError, TypeError, ArithmeticError, NotImplementedError, sp.PolynomialError): return []


def _difference_of_squares(expr,x):
    """Recognize exact two-term polynomial squares with rational coefficients."""
    if not _small_expr(expr) or not expr.is_polynomial(x): return None
    try:
        terms=sp.Poly(expr,x).terms()
        if len(terms)!=2:return None
        pos=[(n[0],c) for n,c in terms if c.is_positive is True]
        neg=[(n[0],c) for n,c in terms if c.is_negative is True]
        if len(pos)!=1 or len(neg)!=1:return None
        (n,a),(m,b)=pos[0],neg[0]
        if n%2 or m%2 or not (sp.sqrt(a).is_Rational and sp.sqrt(-b).is_Rational):return None
        u,w=sp.sqrt(a)*x**(n//2),sp.sqrt(-b)*x**(m//2)
        if not _same_expression((u-w)*(u+w),expr):return None
        return ("Difference of two squares", "Use A²−B²=(A−B)(A+B). Preserve any original denominator restrictions.",rf"{_latex(expr)}=({_latex(u-w)})({_latex(u+w)})")
    except (Unsupported, Undefined, ValueError, TypeError, ArithmeticError, NotImplementedError, sp.PolynomialError): return None


def _power_primitive(expr, x, segment):
    """Certified narrow teaching rule: bounded-size real polynomial or monomial.

    The fractional-power rule is used only for positive x. No new solver
    capability is implied, and the caller cross-checks the endpoint result.
    """
    if not _small_expr(expr):
        return None
    if expr.is_polynomial(x):
        poly = sp.Poly(expr, x)
        if poly.degree() > 12 or len(poly.terms()) > 12:
            return None
        primitive = sp.Add(*(c*x**(n[0]+1)/sp.Integer(n[0]+1) for n,c in poly.terms()))
        return primitive, "Power rule and linearity", "Integrate each term using the power rule; a constant integrates to a linear term."
    coeff, power = expr.as_coeff_exponent(x)
    if coeff.has(x) or coeff.is_real is not True or not power.is_Rational or abs(power) > 12:
        return None
    if power == -1:
        # The signed interval excludes zero; the derivative proof below uses ln(x)
        # only on positive x. Negative intervals use ln(-x).
        if segment.inf >= 0:
            primitive = coeff*sp.log(x)
        elif segment.sup <= 0:
            primitive = coeff*sp.log(-x)
        else:
            return None
        return primitive, "Reciprocal rule", "On this interval integrate the reciprocal using the natural logarithm."
    if not power.is_integer and segment.inf < 0:
        return None
    primitive = coeff*x**(power+1)/(power+1)
    return primitive, "Power rule", "Increase the exponent by one and divide by the new exponent (which is nonzero)."


def _real_log_derivative(expr, x):
    """Only call after checking the original domain of ln|g|."""
    proof = expr.replace(lambda z: z.func == sp.log and len(z.args)==1 and z.args[0].func==sp.Abs,
                         lambda z: sp.log(z.args[0].args[0]))
    return sp.diff(proof,x)


def _advanced_integration(expr, x, allowed, expected=None):
    """Optional real elementary teaching trace; never changes solver verdict.

    Every transformation and primitive is checked against the actual expression
    and the certified original domain. Unsupported rules return no trace.
    """
    if not _small_expr(expr) or expr.free_symbols-{x} or x.is_real is not True:
        return None
    v=_latex(x)
    def covers(f):
        return allowed.is_subset(_domain(f,x,sp.S.Reals,{})) is True
    def cert(f, integrand):
        return covers(f) and _same_expression(_real_log_derivative(f,x),integrand)
    def finish(f, steps):
        if not cert(f,expr): return None
        if expected is not None and not _same_expression(f,expected):
            offset=sp.simplify(f-expected)
            if offset.has(x) or offset.is_real is not True or offset.is_finite is not True: return None
            steps=steps+[("Equivalent antiderivative forms", "The two primitives differ by a fixed constant, absorbed into the arbitrary integration constant.", rf"{_latex(f)}=\left({_latex(expected)}\right)+\left({_latex(offset)}\right)")]
        return f,steps
    def integ(f, var=v): return rf"\int { _latex(f)}\,d{var}"
    def lin_primitive(f):
        # A linear-argument exponential or sine/cosine only.
        coeff, core=f.as_independent(x,as_Add=False)
        if core.func not in (sp.exp,sp.sin,sp.cos): return None
        g=core.args[0]; a=sp.diff(g,x)
        if a.has(x) or a.is_zero is not False or a.is_real is not True: return None
        base={sp.exp:sp.exp(g),sp.sin:-sp.cos(g),sp.cos:sp.sin(g)}[core.func]
        return coeff*base/a
    try:
        # 1. Polynomial times a linear exponential or trigonometric function.
        # A single parts step is sufficient for a degree-one polynomial.
        if expr.is_Mul and x.name not in ("u","v"):
            for core in expr.args:
                if core.func not in (sp.exp,sp.sin,sp.cos): continue
                p=sp.cancel(expr/core)
                if not p.is_polynomial(x) or sp.Poly(p,x).degree()!=1: continue
                q=lin_primitive(core)
                if q is None or not cert(q,core): continue
                dp=sp.diff(p,x); rem=dp*q; r=lin_primitive(rem)
                if r is None or not cert(r,rem) or not covers(p) or not covers(rem): continue
                f=p*q-r
                got=finish(f,[
                    ("Integration by parts", "Choose the linear polynomial as u: its derivative is constant. Integrate the remaining factor as dv.", rf"u={_latex(p)},\quad dv={_latex(core)}\,d{v}"),
                    ("Differentiate u and integrate dv", "Use the standard antiderivative and include the reciprocal inner slope.", rf"du={_latex(dp)}\,d{v},\quad v={_latex(q)}"),
                    ("Integration by parts formula", "Subtract the remaining integral, not add it.", r"\int u\,dv=uv-\int v\,du"),
                    ("Substitute into parts formula", "The remaining integral has a constant multiplier.", rf"{integ(expr)}=\left({_latex(p)}\right)\left({_latex(q)}\right)-{integ(rem)}"),
                    ("Evaluate remaining integral", "Integrate the remaining exponential or trigonometric term.", rf"{integ(rem)}={_latex(r)}+C"),
                    ("Combine terms", "Combine the boundary product and the remaining antiderivative, with one arbitrary constant.", rf"{integ(expr)}={_latex(f)}+C"),
                ])
                if got:return got
        # 2. Direct reverse chain rule. Never divide by g' in the displayed
        # identity (it may vanish). Only standard, exactly matched outer rules.
        t=sp.Dummy('sub',real=True)
        letter=next(c for c in ('u','t','w') if c!=x.name)
        candidates=[]
        for node in sp.preorder_traversal(expr):
            if node.func in (sp.exp,sp.sin,sp.cos):
                g=node.args[0]; outer=node.func(t)
                h={sp.exp:sp.exp(t),sp.sin:-sp.cos(t),sp.cos:sp.sin(t)}[node.func]
            elif node.is_Pow and node.exp.is_Integer and abs(node.exp)<=12:
                g=node.base;n=node.exp;outer=t**n
                h=sp.log(sp.Abs(t)) if n==-1 else t**(n+1)/(n+1)
            else:continue
            if g==x or not g.has(x) or g.free_symbols-{x} or not _small_expr(g):continue
            candidates.append((g,outer,h))
        for g,outer,h in candidates[:12]:
            dg=sp.diff(g,x); base=dg*outer.subs(t,g)
            if dg.is_zero is True or base.is_zero is True:continue
            k=sp.cancel(expr/base)
            if k.free_symbols or k.is_real is not True or k.is_finite is not True:continue
            if not covers(g) or not covers(base) or not _same_expression(expr,k*base):continue
            f=k*h.subs(t,g)
            display_t=sp.Symbol(letter,real=True)
            got=finish(f,[
                ("Integration by substitution", "Recognize an inner function and its derivative in the integrand (reverse chain rule).", rf"{letter}={_latex(g)},\quad d{letter}={_latex(dg)}\,d{v}"),
                ("Rewrite in the new variable", "Match the integrand exactly, including any constant multiplier. No division by a potentially zero inner derivative is needed.", rf"{integ(expr)}={_latex(k)}\int {_latex(outer.subs(t,display_t))}\,d{letter}"),
                ("Integrate the substituted expression", "Apply the standard antiderivative in the new variable.", rf"{_latex(k)}\int {_latex(outer.subs(t,display_t))}\,d{letter}={_latex(k*h.subs(t,display_t))}+C"),
                ("Back-substitution", "Return to the original variable; retain its original domain.", rf"{integ(expr)}={_latex(f)}+C"),
            ])
            if got:return got
        # 3. Partial fractions with rational coefficients and real linear
        # denominators (including repeated factors and polynomial quotients).
        if expr.is_rational_function(x):
            num,den=sp.fraction(sp.cancel(expr))
            if den.has(x) and sp.Poly(den,x).degree()<=6 and sp.Poly(num,x).degree()<=8:
                decomp=sp.apart(expr,x)
                terms=sp.Add.make_args(decomp)
                if len(terms)>1 and len(terms)<=8 and covers(decomp) and _same_expression(decomp,expr):
                    trace=[("Partial fractions", "Decompose the rational expression into simpler fractions; excluded denominator zeros remain excluded.",rf"{_latex(expr)}={_latex(decomp)}")]
                    # For two distinct rational linear factors, show the
                    # cover-up / coefficient method as a reproducible calculation.
                    roots=sp.roots(den,x)
                    if x.name not in ("A","B") and len(roots)==2 and all(m==1 and r.is_Rational for r,m in roots.items()) and sp.Poly(den,x).degree()==2 and sp.Poly(num,x).degree()<2:
                        r1,r2=sorted(roots,key=sp.default_sort_key)
                        lead=sp.Poly(den,x).LC()
                        A=sp.simplify(num.subs(x,r1)/(lead*(r1-r2)))
                        B=sp.simplify(num.subs(x,r2)/(lead*(r2-r1)))
                        if _same_expression(A/(x-r1)+B/(x-r2),expr) and _same_expression(lead*(A*(x-r2)+B*(x-r1)),num):
                            trace=[("Set up partial fractions", "Use one unknown numerator for each distinct linear factor; multiply by the original denominator.",rf"{_latex(expr)}=\frac{{A}}{{{_latex(x-r1)}}}+\frac{{B}}{{{_latex(x-r2)}}},\quad {_latex(num/lead)}=A\left({_latex(x-r2)}\right)+B\left({_latex(x-r1)}\right)"),
                                   ("Find the coefficients", "Substitute each denominator zero into the polynomial identity (not into the original fraction).",rf"A=\frac{{{_latex(num.subs(x,r1)/lead)}}}{{{_latex(r1-r2)}}}={_latex(A)},\quad B=\frac{{{_latex(num.subs(x,r2)/lead)}}}{{{_latex(r2-r1)}}}={_latex(B)}")]+trace
                    trace.append(("Check the decomposition", "Recombine the fractions to verify the original rational expression on its allowed domain.",rf"{_latex(decomp)}={_latex(expr)}"))
                    primitives=[]
                    for term in terms:
                        if term.is_polynomial(x):
                            p=sp.Poly(term,x)
                            f=sp.Add(*(c*x**(n[0]+1)/(n[0]+1) for n,c in p.terms()))
                        else:
                            c,core=term.as_independent(x,as_Add=False)
                            if not core.is_Pow or not core.exp.is_Integer or not -6<=core.exp<=-1:break
                            g,n=core.base,core.exp
                            if not g.is_polynomial(x) or sp.Poly(g,x).degree()!=1:break
                            slope=sp.diff(g,x)
                            f=c*sp.log(sp.Abs(g))/slope if n==-1 else c*g**(n+1)/(slope*(n+1))
                        if not cert(f,term):break
                        primitives.append(f)
                        trace.append(("Integrate a partial-fraction term", "Use the power rule or the natural-log reciprocal rule, including the inner slope.",rf"{integ(term)}={_latex(f)}+C"))
                    if len(primitives)==len(terms):
                        f=sp.Add(*primitives)
                        got=finish(f,trace+[("Combine antiderivatives", "Add the terms and use one arbitrary constant on each connected interval.",rf"{integ(expr)}={_latex(f)}+C")])
                        if got:return got
        # 4. Sine/cosine squared with a linear argument: double-angle identity.
        c,core=expr.as_independent(x,as_Add=False)
        if core.is_Pow and core.exp==2 and core.base.func in (sp.sin,sp.cos):
            g=core.base.args[0]; a=sp.diff(g,x)
            if not a.has(x) and a.is_real is True and a.is_zero is False:
                sign=-1 if core.base.func==sp.sin else 1
                rewritten=c*(1+sign*sp.cos(2*g))/2
                f=c*(x/2+sign*sp.sin(2*g)/(4*a))
                if covers(rewritten) and _same_expression(sp.trigsimp(expr-rewritten),sp.S.Zero):
                    got=finish(f,[("Double-angle identity", "Reduce the squared trigonometric function using cos(2u)=1−2sin²u=2cos²u−1 (radians).",rf"{_latex(expr)}={_latex(rewritten)}"),("Integrate term by term", "Integrate the constant and cosine term, dividing by the inner slope.",rf"{integ(rewritten)}={_latex(f)}+C")])
                    if got:return got
        return None
    except (Unsupported, Undefined, ValueError, TypeError, ArithmeticError, NotImplementedError, sp.PolynomialError):
        return None


def _segment_derivation(expr, x, segment, value):
    """Generate a trace only after exact derivative and endpoint agreement.

    Restrict to finite segment endpoints and bounded elementary teaching rules;
    the existing integration engine remains authoritative for other cases.
    """
    lo, hi = segment.start, segment.end
    if not (lo.is_finite is True and hi.is_finite is True): return None
    try:
        item = _power_primitive(expr, x, segment)
        advanced = _advanced_integration(expr,x,segment)
        if advanced is not None:
            item = None
        if item is None:
            if advanced is None: return None
            primitive, method_steps = advanced
            # These steps describe an indefinite primitive; endpoint evaluation
            # follows with the original bounds.
            if not _same_expression(_real_log_derivative(primitive,x),expr): return None
        else:
            primitive, label, explanation = item
            if sp.simplify(sp.diff(primitive,x)-expr).is_zero is not True: return None
            method_steps = [(label, explanation, rf"F({_latex(x)})={_latex(primitive)}")]
        if segment.is_subset(_domain(primitive,x,sp.S.Reals,{})) is not True: return None
        low = sp.limit(primitive,x,lo,dir='+')
        high = sp.limit(primitive,x,hi,dir='-')
        if low.has(sp.Limit,sp.nan,sp.zoo) or high.has(sp.Limit,sp.nan,sp.zoo): return None
        delta = high-low
        if delta.has(sp.nan,sp.zoo): return None
        # A real reciprocal on a negative interval can yield a complex branch
        # artifact in SymPy's integral. A certified real endpoint proof may
        # confirm divergence only when the matching signed infinity is present.
        agrees = delta == value or (delta in (sp.oo,-sp.oo) and value.has(delta) and not value.has(-delta))
        if not agrees and sp.simplify(delta-value).is_zero is not True: return None
        if delta not in (sp.oo,-sp.oo) and (delta.is_finite is not True or delta.is_real is not True): return None
        # Use fresh bound letters, not epsilon that can collide with the variable.
        a,b = _latex(lo),_latex(hi); v=_latex(x); f=_latex(primitive)
        return [
            ("Integration interval", "Work on the open interval, using one-sided limits at its endpoints (valid also at regular endpoints).", rf"{a} < {v} < {b}"),
            *method_steps,
            *(([("Choose an antiderivative", "Take the arbitrary constant to be zero for endpoint evaluation.", rf"F({v})={f}")]) if item is None else []),
            ("Verify the antiderivative", "Differentiate F to recover the original integrand on this interval.", rf"F'({v})={_latex(expr)}"),
            ("Endpoint limits", "Take the lower limit from the right and the upper limit from the left.", rf"\lim_{{{v}\to {a}^+}}F({v})={_latex(low)},\quad \lim_{{{v}\to {b}^-}}F({v})={_latex(high)}"),
            ("Subtract endpoint values", "The endpoint limits establish the integral on this interval; an infinite value means divergence.", rf"\int_{{{a}}}^{{{b}}}{_latex(expr)}\,d{v}=\left({_latex(high)}\right)-\left({_latex(low)}\right)={_latex(delta)}"),
        ], delta
    except (Unsupported, Undefined, ValueError, TypeError, ArithmeticError, NotImplementedError, sp.PolynomialError):
        return None

def _ode_polynomial_tree(original, symbols):
    """Allow only rational arithmetic and bounded integer powers. Preserve y=0 exclusions."""
    if not isinstance(original, sp.Expr) or sp.count_ops(original)>45:
        raise Unsupported
    singular = False
    for node in sp.preorder_traversal(original):
        if node.is_Rational:
            if abs(node.p)>10000 or node.q>10000: raise Unsupported
        elif isinstance(node, sp.Symbol):
            if node not in symbols: raise Unsupported
        elif node.is_Add or node.is_Mul:
            continue
        elif node.is_Pow:
            base, power = node.args
            if not power.is_Integer or abs(power)>6: raise Unsupported
            if not base.free_symbols:
                if not base.is_Rational or (base==0 and power<=0): raise Unsupported
            elif base not in symbols:
                raise Unsupported
            elif power<=0:
                if power!=-1 or base!=sp.Symbol('y') or base not in symbols: raise Unsupported
                singular=True
        else:
            raise Unsupported
    return singular


def _separable_ode_teaching(original, initial=None):
    """Exact first-order y'=P(x)y^n for rational polynomial P, n=-1,0,1,2.
    No arbitrary dsolve, no numerical guesses. Each explicit branch is certified.
    Initial values are exact rationals; singular branches retain their domain.
    """
    sx,sy=sp.symbols('x y'); x,y,C=sp.symbols('x y C', real=True)
    singular=_ode_polynomial_tree(original,{sx,sy})
    rhs=sp.expand(original.xreplace({sx:x,sy:y}))
    if rhs==0:
        if singular: raise Unsupported
        P,n=sp.S.Zero,0
    else:
        P,n=None,None
        for exponent in (-1,0,1,2):
            f=sp.cancel(rhs/y**exponent)
            if not f.has(y) and f.is_polynomial(x): P,n=f,exponent;break
        if P is None or (singular != (n==-1)): raise Unsupported
    poly=sp.Poly(P,x,domain=sp.QQ)
    if poly.degree()>4 or any(abs(c.p)>100000 or c.q>100000 for c in poly.all_coeffs()): raise Unsupported
    F=sp.integrate(P,x)
    if sp.expand(sp.diff(F,x)-P)!=0: raise Unsupported
    L=_latex; records=[]
    def emit(label,explanation,formula): records.append((label,explanation,formula))
    def verify(expr):
        if sp.simplify(sp.diff(expr,x)-rhs.subs(y,expr))!=0: raise Unsupported
    def equation(expr):return 'y='+L(expr)
    emit('Identify the differential equation', 'The independent variable is x and the dependent variable is y. The right-hand side has a polynomial factor in x and a single power of y.',r'\frac{dy}{dx}='+L(rhs))
    if n==0:
        emit('Integrate directly','The right-hand side does not depend on y.',r'y=\int '+L(P)+r'\,dx')
        general=F+C; condition='Defined for all real x.'
        emit('General solution','Introduce one arbitrary real constant of integration.',equation(general))
    elif n==1:
        emit('Equilibrium solution','Before dividing by y, retain the constant solution y=0.',r'y=0')
        emit('Separate variables','For nonzero y, divide by y and multiply by dx.',r'\frac{1}{y}\,dy='+L(P)+r'\,dx')
        emit('Integrate both sides','The real reciprocal integrates to the natural logarithm of the absolute value.',r'\ln|y|='+L(F+C))
        general=C*sp.exp(F); condition='Defined for all real x.'
        emit('Exponentiate and absorb the sign','The arbitrary multiplier may be positive or negative; allowing zero restores the equilibrium.',equation(general)+r',\quad C\in\mathbb R')
    elif n==-1:
        emit('Original restriction','The right-hand side is undefined at y=0.',r'y\ne0')
        emit('Separate variables','Multiply both sides by y dx on the original domain.',r'y\,dy='+L(P)+r'\,dx')
        emit('Integrate both sides','Introduce an arbitrary integration constant.',r'\frac{y^2}{2}='+L(F+C))
        general=sp.sqrt(2*F+C); condition='Use one fixed sign on a connected interval with strictly positive radicand.'
        emit('Resolve the two branches','Multiply by two and rename the arbitrary constant. Both signs are possible; zero is excluded.',r'y=\pm '+L(general)+r',\quad '+L(2*F+C)+'>0')
        verify(-general)
    else:
        emit('Equilibrium solution','Retain y=0 before dividing by y squared.',r'y=0')
        emit('Separate variables','For nonzero y, divide by y squared and multiply by dx.',r'\frac{1}{y^2}\,dy='+L(P)+r'\,dx')
        emit('Integrate both sides','The integral of y to the power minus two is minus one over y.',r'-\frac{1}{y}='+L(F+C))
        general=1/(C-F); condition='Use a connected interval on which the denominator is nonzero; y=0 is also a solution.'
        emit('General solution','Rearrange and rename the arbitrary constant; retain the equilibrium separately.',equation(general)+r',\quad '+L(C-F)+r'\ne0;\quad y=0')
    verify(general)
    if n in (1,2): verify(sp.S.Zero)
    emit('Verify the solution family','Differentiate each stated branch and substitute into the original differential equation on its stated domain.',r'\frac{dy}{dx}-\left('+L(rhs)+r'\right)=0')
    result=(r'y=\pm '+L(general)+r',\quad '+L(2*F+C)+'>0' if n==-1 else equation(general)+(r',\quad '+L(C-F)+r'\ne0;\quad y=0' if n==2 else r',\quad C\in\mathbb R'))
    if initial is not None:
        x0,y0=initial
        if not all(v.is_Rational and abs(v)<=100 and v.q<=10000 for v in (x0,y0)): raise Unsupported
        F0=F.subs(x,x0)
        emit('Apply the initial condition','Substitute the specified x and y values to determine the particular solution.',rf'y({L(x0)})={L(y0)}')
        if n==0: constant=y0-F0; particular=general.subs(C,constant)
        elif n==1: constant=y0*sp.exp(-F0); particular=y0*sp.exp(F-F0)
        elif n==-1:
            if y0==0: raise Undefined
            constant=y0**2-2*F0; particular=sp.sign(y0)*general.subs(C,constant)
            condition='Use the connected interval containing the initial point where the radicand is strictly positive.'
        elif y0==0:
            constant=None; particular=sp.S.Zero; condition='Equilibrium solution, defined for all real x.'
        else:
            constant=1/y0+F0; particular=general.subs(C,constant)
            condition='Use the connected interval containing the initial point where the denominator is nonzero.'
        verify(particular)
        if sp.simplify(particular.subs(x,x0)-y0)!=0: raise Unsupported
        if constant is not None: emit('Determine the constant','Solve for the constant in the general family using the initial condition.', 'C='+L(constant))
        else: emit('Select the equilibrium','A zero initial value selects the equilibrium solution.',r'y=0')
        result=equation(particular)
        if n==-1: result+=r',\quad '+L(2*F+constant)+'>0'
        elif n==2 and y0!=0: result+=r',\quad '+L(constant-F)+r'\ne0'
        emit('Particular solution',condition,result)
        emit('Verify the initial value and differential equation','Exact symbolic substitution gives zero residual and the specified initial value.',rf'y({L(x0)})={L(y0)},\quad \frac{{dy}}{{dx}}-\left({L(rhs)}\right)=0')
    return result,records,condition

def _numerical_teaching(original, operation, lower, upper, count):
    """Bounded real rational-polynomial numerical demonstrations, no root guessing.

    Bisection and trapezium arithmetic are exact. Fixed-point arithmetic rounds
    every iterate to 12 decimal places, nearest (ties to even). A finite sequence
    is not a convergence proof. No unsupported symbolic domain simplification.
    """
    x=sp.Symbol('x'); L=_latex
    _ode_polynomial_tree(original,{x})
    poly=sp.Poly(sp.expand(original),x,domain=sp.QQ)
    if poly.degree()>4 or any(abs(c.p)>100000 or c.q>100000 for c in poly.all_coeffs()): raise Unsupported
    if not isinstance(count,int) or not 1<=count<=20: raise Unsupported
    for v in (lower,upper):
        if v is not None and (not v.is_Rational or abs(v)>100 or v.q>10000): raise Unsupported
    if lower is None: raise Unsupported
    records=[]
    def emit(label,explanation,formula): records.append((label,explanation,formula))
    def f(t): return poly.eval(t)
    def dec(t):
        # Exact rational rounding, not binary floating-point comparisons.
        scale=10**12; n=int(round(t*scale)); sign='-' if n<0 else ''; n=abs(n)
        return sign+str(n//scale)+'.'+str(n%scale).zfill(12)
    if operation=='iterate':
        if upper is not None: raise Unsupported
        emit('Fixed-point equation','Enter the rearrangement g(x). A fixed point solves x=g(x). This is not a proof of equivalence to a different original equation.',r'x_{n+1}='+L(poly.as_expr().subs(x,sp.Symbol('x_n')))+r',\quad x_0='+L(lower))
        emit('Working precision','Use the exact rational starting value; round each subsequent iterate to 12 decimal places (nearest, ties to even).',r'x_{n+1}\approx g(x_n)')
        t=lower; scale=10**12
        for k in range(1,count+1):
            value=f(t)
            if abs(value)>100:
                emit('Iteration stopped','The next value exceeds this teaching engine’s magnitude limit of 100; no convergence or divergence is certified.',rf'|g(x_{{{k-1}}})|>100')
                return None,records,'Iteration exceeded the supported range; no root claimed.'
            next_t=sp.Rational(round(value*scale),scale)
            emit(f'Iteration {k}','Evaluate g at the previous iterate, then round for the next step.',rf'x_{{{k}}}=g\left({dec(t) if k>1 else L(t)}\right)\approx {dec(next_t)}')
            t=next_t
        residual=f(t)-t
        emit('Check the fixed-point residual','Evaluate g(x_n)-x_n using the final rounded iterate. A small residual or repeated rounded values alone do not prove convergence or root accuracy.',rf'g(x_{{{count}}})-x_{{{count}}}\approx {L(sp.N(residual,8))}')
        return rf'x_{{{count}}}\approx {dec(t)}',records,'Finite fixed-point iteration completed; convergence and root accuracy are not certified.'
    if upper is None or not lower<upper: raise Unsupported
    a,b=lower,upper
    if operation=='bisection':
        if poly.is_zero:
            emit('Identically zero','Every point of the specified interval is a root; no isolated root is claimed.',rf'x\in[{L(a)},{L(b)}]')
            return rf'x\in[{L(a)},{L(b)}]',records,'Every point in the interval is a root.'
        fa,fb=f(a),f(b)
        emit('Continuity','A polynomial is continuous throughout the closed interval.',rf'f(x)={L(poly.as_expr())},\quad x\in[{L(a)},{L(b)}]')
        emit('Evaluate endpoints','Use exact rational arithmetic to determine the signs.',rf'f({L(a)})={L(fa)},\quad f({L(b)})={L(fb)}')
        for t,v in ((a,fa),(b,fb)):
            if v==0:
                emit('Exact endpoint root','This endpoint has zero residual; other roots are not excluded.',rf'f({L(t)})=0')
                return 'x='+L(t),records,'Exact endpoint root verified; no uniqueness claimed.'
        if fa*fb>0:
            emit('No sign change','Equal endpoint signs do not establish a root; roots may still exist inside the interval.',r'f(a)f(b)>0')
            return None,records,'No sign-changing bracket established; this does not prove absence of roots.'
        emit('Root existence','Opposite signs and continuity guarantee at least one root in the interval, not uniqueness.',r'f(a)f(b)<0')
        for k in range(1,count+1):
            m=(a+b)/2; fm=f(m)
            if fm==0:
                emit(f'Bisection {k} — exact root','The midpoint has zero residual.',rf'm={L(m)},\quad f(m)=0')
                return 'x='+L(m),records,'Exact midpoint root verified; no uniqueness claimed.'
            if fa*fm<0: b,fb=m,fm
            else: a,fa=m,fm
            emit(f'Bisection {k}','Evaluate the midpoint and keep the half with opposite endpoint signs.',rf'm={L(m)},\quad f(m)={L(fm)},\quad [{L(a)},{L(b)}]')
        m=(a+b)/2; radius=(b-a)/2
        emit('Certified bracket and error bound','At least one root remains in the bracket. The midpoint is at most half the bracket width from a root in it.',rf'x_*\in[{L(a)},{L(b)}],\quad |x_*-{L(m)}|\le {L(radius)}')
        return rf'x\approx {dec(m)},\quad x_*\in[{L(a)},{L(b)}]',records,'Certified sign-changing bracket; displayed midpoint is approximate, not an exact or unique root.'
    if operation!='trapezium': raise Unsupported
    h=(b-a)/count
    values=[f(a+i*h) for i in range(count+1)]
    emit('Equal-width strips','Divide the interval into n equal subintervals.',rf'n={count},\quad h=\frac{{b-a}}{{n}}={L(h)}')
    for i,v in enumerate(values):
        emit(f'Ordinate {i}','Evaluate the polynomial at the specified node.',rf'x_{{{i}}}={L(a+i*h)},\quad f(x_{{{i}}})={L(v)}')
    middle=sum(values[1:-1],sp.S.Zero)
    approx=h*(values[0]+2*middle+values[-1])/2
    emit('Composite trapezium rule','Endpoint ordinates have weight one and interior ordinates have weight two.',r'T=\frac{h}{2}\left[f(x_0)+2\sum_{i=1}^{n-1}f(x_i)+f(x_n)\right]')
    emit('Substitute and calculate','Compute the weighted sum in exact arithmetic; the rule still approximates the integral.',rf'T=\frac{{{L(h)}}}{{2}}\left[({L(values[0])})+2({L(middle)})+({L(values[-1])})\right]={L(approx)}')
    exact=poly.integrate().eval(b)-poly.integrate().eval(a)
    error=approx-exact
    classification='overestimate' if error>0 else 'underestimate' if error<0 else 'exact in this case'
    emit('Independent analytical comparison',f'For this polynomial the exact integral is available. The trapezium result is an {classification}.' if error!=0 else 'For this polynomial the trapezium result equals the exact integral.',rf'I={L(exact)},\quad T-I={L(error)},\quad |T-I|={L(abs(error))}')
    return rf'T={L(approx)}\approx {dec(approx)}',records,'Trapezium approximation computed; exact polynomial reference and signed error shown.'


router = APIRouter(prefix="/solve", tags=["Free-Form CAS Solver"])

SolveOperationId = Literal[
    "solve",
    "differentiate",
    "integrate",
    "limit",
    "simplify",
    "factor",
    "expand",
    "ode",
    "bisection",
    "iterate",
    "trapezium",
]
DomainId = Literal["real", "complex"]


class CustomSolveRequest(BaseModel, extra="forbid", allow_inf_nan=False):
    expression_latex: str = Field(..., min_length=1, max_length=600)
    operation: SolveOperationId = Field(default="solve")
    variable: str = Field(default="x", pattern=r"^[a-zA-Z]$")
    domain: DomainId = Field(default="real")
    # Optional bounds / limit target
    lower_bound_latex: str | None = Field(default=None, max_length=120)
    upper_bound_latex: str | None = Field(default=None, max_length=120)
    limit_point_latex: str | None = Field(default="0", max_length=120)
    limit_direction: Literal["+-", "+", "-"] = Field(default="+-")
    derivative_order: int = Field(default=1, ge=1, le=5)
    numerical_steps: int = Field(default=8, ge=1, le=20, strict=True)


class DerivationStepItem(BaseModel):
    step_number: int
    rule_label: str
    explanation: str
    expression_latex: str


class CustomSolveResponse(BaseModel):
    status: Literal["solved", "syntax_error", "unsolvable"]
    operation: SolveOperationId
    input_latex: str
    parsed_latex: str | None = None
    result_latex: str | None = None
    exact_solutions_latex: list[str] = Field(default_factory=list)
    numeric_approximations: list[str] = Field(default_factory=list)
    steps: list[DerivationStepItem] = Field(default_factory=list)
    message: str
    complex_point: tuple[float, float] | None = None


def _collect_integral_steps(rule, steps: list[DerivationStepItem], sym: sp.Symbol) -> None:
    """Walk SymPy manualintegrate rule tree into readable mathematical steps."""
    if rule is None:
        return
    cls_name = type(rule).__name__
    integrand_ltx = _latex(rule.integrand) if hasattr(rule, "integrand") else ""

    if cls_name == "ConstantRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Constant Rule",
                explanation=f"Integrate constant {_latex(rule.constant)} with respect to {sym}.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym} = {_latex(rule.constant * sym)}",
            )
        )
    elif cls_name == "PowerRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Power Rule",
                explanation=r"Apply $\int u^n\,du = \frac{u^{n+1}}{n+1}$ for $n \neq -1$.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym}",
            )
        )
    elif cls_name == "ReciprocalRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Logarithmic Reciprocal Rule",
                explanation=r"Apply $\int \frac{1}{u}\,du = \ln|u|$.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym} = \ln\left|{_latex(rule.base)}\right|",
            )
        )
    elif cls_name == "ExpRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Exponential Rule",
                explanation="Integrate exponential term.",
                expression_latex=rf"\int {integrand_ltx}\,d{sym}",
            )
        )
    elif cls_name in ("SinRule", "CosRule", "Sec2Rule", "Csc2Rule"):
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Standard Trigonometric Antiderivative",
                explanation=f"Apply standard trigonometric antiderivative ({cls_name.replace('Rule', '')}).",
                expression_latex=rf"\int {integrand_ltx}\,d{sym}",
            )
        )
    elif cls_name == "PartsRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Integration by Parts",
                explanation=rf"Choose $u = {_latex(rule.u)}$ and $dv = {_latex(rule.dv)}\,d{sym}$, using $\int u\,dv = uv - \int v\,du$.",
                expression_latex=rf"u = {_latex(rule.u)}, \quad dv = {_latex(rule.dv)}\,d{sym}",
            )
        )
        if hasattr(rule, "v_step"):
            _collect_integral_steps(rule.v_step, steps, sym)
        if hasattr(rule, "second_step"):
            _collect_integral_steps(rule.second_step, steps, sym)
    elif cls_name == "URule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="u-Substitution",
                explanation=rf"Substitute $u = {_latex(rule.u_func)}$ so $du = {_latex(sp.diff(rule.u_func, sym))}\,d{sym}$.",
                expression_latex=rf"u = {_latex(rule.u_func)}",
            )
        )
        if hasattr(rule, "substep"):
            _collect_integral_steps(rule.substep, steps, sym)
    elif cls_name == "AddRule":
        steps.append(
            DerivationStepItem(
                step_number=len(steps) + 1,
                rule_label="Linearity of Integration",
                explanation="Split integral term-by-term across sums/differences.",
                expression_latex=rf"\int \left({integrand_ltx}\right)d{sym}",
            )
        )
        for sub in getattr(rule, "substeps", []):
            _collect_integral_steps(sub, steps, sym)
    elif cls_name == "ConstantTimesRule":
        if hasattr(rule, "substep"):
            _collect_integral_steps(rule.substep, steps, sym)


def _solve_custom_expression(payload: CustomSolveRequest) -> CustomSolveResponse:
    universe = sp.S.Reals if payload.domain == "real" else sp.S.Complexes
    var_sym = sp.Symbol(payload.variable, **{payload.domain: True})
    steps: list[DerivationStepItem] = []
    parsed_ltx = None
    def response(status, message, result=None, exact=None, approx=None, complex_point=None):
        return CustomSolveResponse(status=status, operation=payload.operation,
            input_latex=payload.expression_latex, parsed_latex=parsed_ltx,
            result_latex=result, exact_solutions_latex=exact or [],
            numeric_approximations=approx or [], steps=steps, message=message, complex_point=complex_point)
    def step(label, explanation, latex):
        steps.append(DerivationStepItem(step_number=len(steps)+1, rule_label=label,
            explanation=explanation, expression_latex=latex))
    def fail(message):
        return response("unsolvable", message)
    def complete(value):
        return (not value.has(sp.Integral, sp.Derivative, sp.Limit, sp.ConditionSet,
                              sp.nan, sp.zoo, sp.oo, -sp.oo, sp.AccumBounds)
                and value.is_finite is not False)
    def parse_bound(raw):
        if raw.strip() in (r"\infty", "oo", "inf", "+oo"):
            return sp.oo
        if raw.strip() in (r"-\infty", "-oo", "-inf"):
            return -sp.oo
        obj = safe_parse_latex(raw)
        return obj.xreplace(constants)
    def restriction(domain):
        return "" if domain == universe else " Original allowed domain: " + _domain_text(domain) + "."
    constants = {sp.Symbol("pi"): sp.pi, sp.Symbol("e"): sp.E, sp.Symbol("i"): sp.I}
    try:
        original = safe_parse_latex(payload.expression_latex)
        parsed_ltx = _latex(original)
        if payload.operation in ("bisection", "iterate", "trapezium"):
            if payload.domain != "real" or payload.variable != "x":
                return fail("Numerical teaching uses real x and rational polynomials.")
            lo,hi=payload.lower_bound_latex,payload.upper_bound_latex
            if not lo or (payload.operation != "iterate" and not hi) or (payload.operation == "iterate" and hi is not None):
                return fail("Enter the required numerical bounds or starting value.")
            def numeric_value(raw):
                if raw is None: return None
                value=safe_parse_latex(raw)
                _ode_polynomial_tree(value,set())
                return sp.simplify(value)
            result,records,message=_numerical_teaching(original,payload.operation,numeric_value(lo),numeric_value(hi),payload.numerical_steps)
            for record in records: step(*record)
            return response("solved" if result is not None else "unsolvable",message,result)
        if payload.operation == "ode":
            if payload.domain != "real" or payload.variable != "x":
                return fail("Differential equation teaching uses real x and y, with x as the independent variable.")
            lo,hi=payload.lower_bound_latex,payload.upper_bound_latex
            initial=None
            if lo is not None or hi is not None:
                if not lo or not hi: return fail("Enter both initial values x0 and y0, or leave both blank.")
                values=[]
                for raw in (lo,hi):
                    value=safe_parse_latex(raw)
                    _ode_polynomial_tree(value,set())
                    values.append(sp.simplify(value))
                initial=tuple(values)
            result, records, condition=_separable_ode_teaching(original,initial)
            for record in records: step(*record)
            return response("solved", "Verified separable differential equation. "+condition,result)
        if not isinstance(original, (sp.Expr, sp.Equality)):
            return fail("Only expressions and single equations are supported.")
        if payload.variable in ("e", "i"):
            return fail("Choose a variable other than reserved mathematical constants e and i.")
        if payload.operation != "solve" and isinstance(original, sp.Equality):
            if not (isinstance(original.lhs, sp.Symbol) and original.lhs.name != payload.variable
                    and original.lhs not in original.rhs.free_symbols):
                return fail("For this operation enter an expression or a function assignment such as y=f(x).")
            original = original.rhs
        substitutions = constants | {s: sp.Symbol(s.name, **{payload.domain: True})
            for s in original.free_symbols if s not in constants}
        # A narrow identity certificate avoids undecidable emptiness of the
        # union of periodic zero/pole sets. Never relax the general verifier.
        if payload.operation == "simplify" and universe == sp.S.Reals and not isinstance(original, sp.Equality):
            certified = _sine_over_tangent_certificate(original, var_sym, substitutions)
            if certified is not None:
                angle, allowed, result = certified
                t = _latex(angle)
                step("Original domain", "Tangent must be defined and nonzero, so both sine and cosine of the angle must be nonzero.", rf"\sin({t})\ne0,\quad\cos({t})\ne0,\quad {_latex(var_sym)}\in {_latex(allowed)}")
                step("Tangent quotient identity", "Replace tangent by sine divided by cosine only on the original allowed domain.", rf"\tan({t})=\frac{{\sin({t})}}{{\cos({t})}}")
                step("Cancel the nonzero factor", "Sine is nonzero on this domain, so cancellation is valid; excluded values remain excluded.", rf"\frac{{\sin({t})}}{{\tan({t})}}=\frac{{\sin({t})\cos({t})}}{{\sin({t})}}={_latex(result)}")
                step("Verified identity on the original domain", "The transformed expression is defined throughout the allowed domain; the identity does not extend the original domain.", rf"{_latex(result)},\quad {_latex(var_sym)}\in {_latex(allowed)}")
                return response("solved", "Completed transformation."+restriction(allowed), _latex(result))
        # Compute the domain from the unreduced parse tree, before substitution or cancellation.
        tangent_certified=False
        try:
            allowed = _domain(original, var_sym, universe, substitutions)
        except Unsupported:
            allowed = _simple_tangent_original(original,var_sym,substitutions) if payload.operation=="solve" and universe==sp.S.Reals else None
            if allowed is None: raise
            tangent_certified=True
        # Substituting real assumptions can collapse an equation to True/False.
        # Preserve both original sides for the residual and teaching derivation.
        if isinstance(original, sp.Equality):
            parsed = sp.Eq(original.lhs.xreplace(substitutions),
                           original.rhs.xreplace(substitutions), evaluate=False)
        else:
            parsed = original.xreplace(substitutions)
        expr = parsed
        parameters = parsed.free_symbols - {var_sym}
        if payload.operation == "solve":
            if parameters:
                return fail("Parameterized equations require explicit parameter assumptions; no exact solution claimed.")
            residual = sp.simplify(parsed.lhs - parsed.rhs) if isinstance(parsed, sp.Equality) else parsed
            bounds = None
            if payload.lower_bound_latex is not None or payload.upper_bound_latex is not None:
                if universe != sp.S.Reals or not payload.lower_bound_latex or not payload.upper_bound_latex:
                    return fail("Provide both finite real closed interval bounds, in radians for trigonometric equations.")
                lo, hi = parse_bound(payload.lower_bound_latex), parse_bound(payload.upper_bound_latex)
                if not all(isinstance(v,sp.Expr) and v.is_real is True and v.is_finite is True and not v.free_symbols for v in (lo,hi)) or (lo<=hi)!=sp.S.true:
                    return fail("Use finite real bounds in increasing order.")
                bounds=(lo,hi)
            trig = _trig_equation_teaching(residual,var_sym,allowed,bounds) if universe==sp.S.Reals else None
            if tangent_certified and trig is None:
                return fail("Exact tangent domain was established, but this equation is outside the supported affine tangent scope.")
            if bounds is not None and trig is None:
                return fail("Interval teaching supports real affine sine, cosine, tangent and auxiliary-angle equations only; no unrestricted result substituted.")
            roots = trig[0] if trig is not None else sp.solveset(residual, var_sym, domain=universe) & allowed
            if roots.has(sp.ConditionSet, sp.Float):
                return fail("Unresolved symbolic solution set; no exact root claim.")
            step("Allowed domain", "Retain the original expression restrictions before solving.",
                 rf"{payload.variable}\in {_latex(allowed)}")
            step("Standard form", "Subtract the right side (if present) and simplify only on the allowed domain.", rf"R({payload.variable})={_latex(residual)}=0")
            if trig is not None:
                for label, explanation, latex in trig[1]: step(label,explanation,latex)
            for label, explanation, latex in _quadratic_teaching(residual,var_sym,universe):
                step(label,explanation,latex)
            if _small_expr(residual) and residual.is_polynomial(var_sym):
                factored = sp.factor(residual)
                if factored != residual and sp.expand(factored-residual) == 0:
                    step("Factorization", "An equivalent factorization of the residual; set the product equal to zero.", rf"{_latex(factored)}=0")
            if roots == sp.S.EmptySet:
                step("Apply the original domain", "No candidate satisfies the equation and its original domain" + (" within the requested closed interval." if bounds is not None else "."), r"\emptyset")
                return response("solved", ("No solution in the requested closed interval." if bounds is not None else "No solution in the original allowed domain."), r"\emptyset")
            if isinstance(roots, sp.FiniteSet):
                ordered = sorted(roots, key=sp.default_sort_key)
                # Verify each candidate against the original domain and residual.
                for root in ordered:
                    in_domain=allowed.contains(root)==sp.S.true
                    if tangent_certified and trig is not None:
                        in_domain=all(sp.simplify(sp.cos(a.args[0].subs(var_sym,root))).is_zero is False for a in residual.atoms(sp.tan))
                    if not in_domain or sp.simplify(residual.subs(var_sym,root)).is_zero is not True:
                        return fail("A candidate root could not be verified against the original equation.")
                if universe==sp.S.Complexes:
                    for record in _complex_quadratic_teaching(residual,var_sym,roots):step(*record)
                exact = [rf"{payload.variable} = {_latex(root)}" for root in ordered]
                approx = []
                for root in ordered:
                    try:
                        value = complex(root.evalf(10))
                        approx.append(f"{payload.variable} ≈ {value.real:.6g}" if root.is_real is True
                                      else f"{payload.variable} ≈ {value.real:.6g} {value.imag:+.6g}i")
                    except (ValueError, TypeError, OverflowError):
                        pass
                result = r", \quad ".join(exact)
                if len(ordered)<=6:
                    for root in ordered:
                        step("Check a candidate", "The candidate belongs to the original domain and makes the residual zero.", rf"{payload.variable}={_latex(root)},\quad R({_latex(root)})=0")
                step("Verified roots", "Roots satisfy the equation on its original domain.", result)
                return response("solved", f"Found {len(ordered)} exact solution(s)." + (" Within the requested closed interval." if bounds is not None else "") + restriction(allowed), result, exact, approx)
            result = rf"{payload.variable}\in {_latex(roots)}"
            step("Symbolic solution set", "Intersect the solution set with the original domain.", result)
            return response("solved", "Symbolic solution set." + restriction(allowed), result, [result])
        if payload.operation == "differentiate":
            # Nonsmooth derivatives need a separate pointwise differentiability proof.
            if expr.has(sp.Abs, sp.Piecewise, sp.sign):
                return fail("Pointwise differentiability of this nonsmooth expression is not established.")
            current = expr
            derivative_domain = allowed
            for k in range(1, payload.derivative_order+1):
                raw = sp.diff(current, var_sym)
                derivative_domain &= _domain(raw, var_sym, universe, {})
                prior = current
                current = sp.simplify(raw)
                if not complete(current):
                    return fail("Derivative could not be resolved exactly.")
                rule = "Differentiate and simplify on the applicable domain."
                if prior.is_polynomial(var_sym):
                    rule = "For a polynomial, expand if needed, then use linearity and the power rule; the derivative of a constant is zero."
                if universe==sp.S.Reals:
                    for label, explanation, latex in _derivative_teaching(prior,var_sym,current,derivative_domain.interior):
                        step(label,explanation,latex)
                step(f"Order-{k} derivative", rule, rf"\frac{{d}}{{d{payload.variable}}}\left[{_latex(prior)}\right]={_latex(current)}")
            # A real boundary point does not automatically admit a two-sided derivative.
            if universe == sp.S.Reals:
                derivative_domain = derivative_domain.interior
            if derivative_domain.is_empty is not False:
                return fail("Derivative domain could not be established.")
            step("Derivative domain", "Derivative is asserted only on this domain.", rf"{payload.variable}\in {_latex(derivative_domain)}")
            return response("solved", "Computed derivative." + restriction(derivative_domain), _latex(current))
        if payload.operation == "integrate":
            has_lower = bool(payload.lower_bound_latex and payload.lower_bound_latex.strip())
            has_upper = bool(payload.upper_bound_latex and payload.upper_bound_latex.strip())
            if has_lower != has_upper:
                return fail("A definite integral requires both lower and upper bounds.")
            if parameters:
                return fail("Integral with unspecified parameters requires additional assumptions.")
            if has_lower:
                if universe != sp.S.Reals:
                    return fail("Complex definite integration needs an explicitly defined contour; not supported.")
                a, b = parse_bound(payload.lower_bound_latex), parse_bound(payload.upper_bound_latex)
                if not all(v in (sp.oo,-sp.oo) or (v.is_real is True and v.is_finite is True and not v.free_symbols) for v in (a,b)):
                    return fail("Bounds must be explicit real numbers or signed infinity.")
                if a == b:
                    if a.is_finite is True and allowed.contains(a) == sp.S.true:
                        return response("solved", "Equal bounds at a defined point.", "0")
                    return fail("Equal bounds at an undefined or infinite point are not accepted.")
                orientation = 1
                if (a > b) == sp.S.true:
                    a,b,orientation = b,a,-1
                elif (a < b) != sp.S.true:
                    return fail("Integration bound ordering could not be established.")
                interior = sp.Interval.open(a,b)
                missing = interior - allowed
                if missing == sp.S.EmptySet:
                    poles = []
                elif isinstance(missing, sp.FiniteSet):
                    poles = sorted(missing, key=sp.default_sort_key)
                    # Finite real numbers ordered by mathematical comparison, not expression syntax.
                    from functools import cmp_to_key
                    def compare(u,v):
                        if (u < v) == sp.S.true: return -1
                        if (u > v) == sp.S.true: return 1
                        if u == v: return 0
                        raise Unsupported
                    poles = sorted(poles, key=cmp_to_key(compare))
                else:
                    return fail("Integrand is undefined on part of the real interval, or its domain is unresolved.")
                # Split interior exclusions before integrating so principal values cannot masquerade as integrals.
                total = sp.S.Zero
                from sympy.calculus.util import continuous_domain
                for lo,hi in zip([a]+poles,poles+[b]):
                    segment = sp.Interval.open(lo,hi)
                    if segment.is_subset(allowed) is not True or segment.is_subset(continuous_domain(expr,var_sym,segment)) is not True:
                        return fail("Continuity on an integration segment could not be established.")
                    value = sp.integrate(expr,(var_sym,lo,hi))
                    trace = _segment_derivation(expr,var_sym,segment,value) if len(poles)<=3 else None
                    if trace:
                        for label, explanation, latex in trace[0]: step(label,explanation,latex)
                    if value in (sp.oo,-sp.oo,sp.zoo,sp.nan) or value.has(sp.oo,-sp.oo,sp.zoo,sp.nan):
                        if trace and trace[1] in (sp.oo,-sp.oo):
                            step("Divergence", "At least one segment has an infinite improper integral. The original integral has no finite value.", r"\text{Divergent}")
                            return fail("The improper integral diverges; no finite integral value.")
                        return fail("Improper integral diverges or is undefined on a segment; no finite integral value.")
                    if not complete(value) or value.is_real is not True or value.is_finite is not True:
                        return fail("Convergence or exact real integral value could not be established.")
                    total += value
                value = sp.simplify(orientation*total)
                step("Definite integral", "Combine the segment values and apply the original bound orientation." if orientation==1 else "The original bounds were reversed; negate the sum of the ascending segment values.", _latex(value))
                if value.is_real is not True or value.is_finite is not True or not complete(value):
                    return fail("Combined integral value could not be verified as finite and real.")
                approx = []
                try:
                    approx = [f"≈ {float(value.evalf(10)):.6g}"]
                except (ValueError, TypeError, OverflowError):
                    pass
                return response("solved", "Evaluated convergent real integral.", _latex(value), approx=approx)
            antideriv = sp.integrate(expr,var_sym)
            if not complete(antideriv):
                return fail("No resolved symbolic antiderivative.")
            if universe == sp.S.Reals:
                # Real logarithmic antiderivatives use absolute values on intervals avoiding zeros.
                antideriv = antideriv.replace(lambda z: z.func == sp.log and len(z.args)==1 and z.args[0].is_real is True,
                                               lambda z: sp.log(sp.Abs(z.args[0])))
            ant_domain = _domain(antideriv,var_sym,universe,{})
            if allowed.is_subset(ant_domain) is not True:
                return fail("Antiderivative domain does not cover the original allowed domain.")
            # On the certified real domain, d ln|u|/dx = u'/u for nonzero real u.
            proof_expr = antideriv.replace(lambda z: universe==sp.S.Reals and z.func==sp.log and z.args[0].func==sp.Abs,
                                           lambda z: sp.log(z.args[0].args[0]))
            if sp.simplify(sp.diff(proof_expr,var_sym)-expr).is_zero is not True:
                return fail("Antiderivative derivative check could not be established.")
            result = rf"{_latex(antideriv)} + C"
            if allowed != universe:
                step("Original domain", "The arbitrary constant is chosen separately on each connected interval.", rf"{payload.variable}\in {_latex(allowed)}")
            if universe == sp.S.Reals and expr == 1/var_sym:
                step("Reciprocal rule", "The real reciprocal has a natural-log antiderivative of the absolute value on each interval avoiding zero.", rf"\int \frac{{1}}{{{payload.variable}}}\,d{payload.variable}={result}")
            else:
                advanced = _advanced_integration(expr,var_sym,allowed,antideriv) if universe == sp.S.Reals else None
                if advanced:
                    for label, explanation, latex in advanced[1]: step(label,explanation,latex)
                elif expr.is_polynomial(var_sym):
                    step("Power rule and linearity", "Integrate each polynomial term, increasing its exponent by one and dividing by the new exponent.", result)
            step("Verified antiderivative", "Differentiation recovers the integrand; C is arbitrary on each connected interval.", rf"\frac{{d}}{{d{payload.variable}}}\left({_latex(antideriv)}+C\right)={_latex(expr)}")
            return response("solved", "Computed symbolic antiderivative; C is independent on each connected interval."+restriction(allowed),result)
        if payload.operation == "limit":
            if universe != sp.S.Reals or parameters:
                return fail("This limit requires additional domain or parameter assumptions.")
            point = parse_bound(payload.limit_point_latex or "0")
            if point not in (sp.oo,-sp.oo) and (point.is_real is not True or point.is_finite is not True or point.free_symbols):
                return fail("Approach point must be an explicit real value or signed infinity.")
            def side(direction):
                interval = sp.Interval.open(point,sp.oo) if direction=="+" else sp.Interval.open(-sp.oo,point)
                if (allowed & interval).closure.contains(point) != sp.S.true:
                    raise Unsupported
                return sp.limit(expr,var_sym,point,dir=direction)
            if point in (sp.oo,-sp.oo):
                if (point == sp.oo and allowed.sup != sp.oo) or (point == -sp.oo and allowed.inf != -sp.oo):
                    return fail("Original domain does not extend to this infinity.")
                value = sp.limit(expr,var_sym,point)
            elif payload.limit_direction == "+-":
                left,right = side("-"),side("+")
                if all(v in (sp.oo,-sp.oo) or (complete(v) and v.is_real is True and v.is_finite is True) for v in (left,right)):
                    abs_ratio = point==0 and expr == sp.Abs(var_sym)/var_sym and left==-1 and right==1
                    left_note = "For negative values, absolute value changes the sign: |x| = −x, so |x|/x = −1.".replace("x",payload.variable) if abs_ratio else "Approach the point from smaller values in the original domain."
                    right_note = "For positive values, |x| = x, so |x|/x = 1. The one-sided values differ.".replace("x",payload.variable) if abs_ratio else "Approach the point from larger values in the original domain."
                    step("Left-hand limit", left_note, rf"\lim_{{{payload.variable}\to {_latex(point)}^-}}\left({_latex(expr)}\right)={_latex(left)}")
                    step("Right-hand limit", right_note, rf"\lim_{{{payload.variable}\to {_latex(point)}^+}}\left({_latex(expr)}\right)={_latex(right)}")
                if left != right and sp.simplify(left-right).is_zero is not True:
                    if not all(v in (sp.oo,-sp.oo) or (complete(v) and v.is_real is True and v.is_finite is True) for v in (left,right)) or (left not in (sp.oo,-sp.oo) and right not in (sp.oo,-sp.oo) and sp.simplify(left-right).is_zero is not False):
                        return fail("Two-sided limit is unresolved; no verified comparison of one-sided values.")
                    return fail("Two-sided limit does not exist: left = "+sp.sstr(left)+", right = "+sp.sstr(right)+".")
                value=left
            else:
                value=side(payload.limit_direction)
            if value not in (sp.oo,-sp.oo) and (not complete(value) or value.is_real is not True or value.is_finite is not True):
                return fail("Limit is unresolved or undefined.")
            step("Symbolic limit", "Evaluate the requested approach on the original domain.", _latex(value))
            return response("solved", "Evaluated extended-real limit." if value in (sp.oo,-sp.oo) else "Evaluated real limit.",_latex(value))
        operation = {"factor":sp.factor,"expand":sp.expand,"simplify":sp.simplify}[payload.operation]
        result = operation(expr)
        identities = _trig_identity_teaching(expr,var_sym,allowed) if payload.operation in ("simplify","expand") and universe==sp.S.Reals else []
        if payload.operation=="expand" and identities and not result.has(sp.tan,sp.cot,sp.sec,sp.csc):
            expanded=sp.expand_trig(result)
            if _small_expr(expanded) and sp.trigsimp(expanded-expr)==0:
                result=expanded
        if not complete(result) or allowed.is_subset(_domain(result,var_sym,universe,{})) is not True:
            return fail("Transformation could not preserve the original domain.")
        for label, explanation, latex in identities: step(label,explanation,latex)
        if payload.operation=="simplify" and universe==sp.S.Reals and expr.has(sp.sin,sp.cos) and result==1 and _small_expr(expr):
            if sp.trigsimp(expr-1)==0:
                step("Trigonometric identity check", "The symbolic difference is exactly zero on the original allowed domain; numerical samples alone do not prove an identity.",rf"{_latex(expr)}-1=0")
        if payload.operation=="simplify" and _small_expr(expr) and expr.is_rational_function(var_sym):
            numerator, denominator = sp.fraction(expr)
            if denominator != 1:
                fn, fd = sp.factor(numerator), sp.factor(denominator)
                if sp.expand(fn-numerator)==0 and sp.expand(fd-denominator)==0:
                    identity=_difference_of_squares(numerator,var_sym)
                    if identity: step(*identity)
                    step("Factor numerator and denominator", "Factor separately before cancelling; the original denominator must remain nonzero.", rf"\frac{{{_latex(fn)}}}{{{_latex(fd)}}}")
        if payload.operation=="factor":
            identity=_difference_of_squares(expr,var_sym)
            if identity: step(*identity)
        complex_point=None
        if universe==sp.S.Complexes and payload.operation in ("simplify","expand"):
            records,complex_point=_complex_number_teaching(original,substitutions,result)
            for record in records:step(*record)
        step("Algebraic transformation", "Equivalent only on the original allowed domain.",rf"{_latex(expr)}={_latex(result)}")
        if allowed != universe:
            step("Original domain", "Excluded values remain excluded even after cancellation.",rf"{payload.variable}\in {_latex(allowed)}")
        return response("solved", "Completed transformation."+restriction(allowed),_latex(result),complex_point=complex_point)
    except MathParseError:
        return response("syntax_error","Check mathematical syntax and any bounds or approach point.")
    except Undefined:
        return fail("Expression is undefined in the selected domain.")
    except (Unsupported, NotImplementedError, ValueError, TypeError, ArithmeticError, sp.PolynomialError):
        return fail("Mathematical domain or exact result could not be established; no solution claimed.")


@router.post("", response_model=CustomSolveResponse)
async def solve_custom(
    payload: CustomSolveRequest, request: Request
) -> CustomSolveResponse:
    return await request.app.state.workers.run("solve", payload, request)
