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


def _segment_derivation(expr, x, segment, value):
    """Generate a trace only after exact derivative and endpoint agreement.

    Restrict to finite segment endpoints and elementary bounded-size powers;
    the existing integration engine remains authoritative for other cases.
    """
    lo, hi = segment.start, segment.end
    if not (lo.is_finite is True and hi.is_finite is True): return None
    try:
        item = _power_primitive(expr, x, segment)
        if item is None: return None
        primitive, label, explanation = item
        if sp.simplify(sp.diff(primitive,x)-expr).is_zero is not True: return None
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
            (label, explanation, rf"F({v})={f}"),
            ("Verify the antiderivative", "Differentiate F to recover the original integrand on this interval.", rf"F'({v})={_latex(expr)}"),
            ("Endpoint limits", "Take the lower limit from the right and the upper limit from the left.", rf"\lim_{{{v}\to {a}^+}}F({v})={_latex(low)},\quad \lim_{{{v}\to {b}^-}}F({v})={_latex(high)}"),
            ("Subtract endpoint values", "The endpoint limits establish the integral on this interval; an infinite value means divergence.", rf"\int_{{{a}}}^{{{b}}}{_latex(expr)}\,d{v}=\left({_latex(high)}\right)-\left({_latex(low)}\right)={_latex(delta)}"),
        ], delta
    except (Unsupported, Undefined, ValueError, TypeError, ArithmeticError, NotImplementedError, sp.PolynomialError):
        return None

router = APIRouter(prefix="/solve", tags=["Free-Form CAS Solver"])

SolveOperationId = Literal[
    "solve",
    "differentiate",
    "integrate",
    "limit",
    "simplify",
    "factor",
    "expand",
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
    def response(status, message, result=None, exact=None, approx=None):
        return CustomSolveResponse(status=status, operation=payload.operation,
            input_latex=payload.expression_latex, parsed_latex=parsed_ltx,
            result_latex=result, exact_solutions_latex=exact or [],
            numeric_approximations=approx or [], steps=steps, message=message)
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
        # Compute the domain from the unreduced parse tree, before substitution or cancellation.
        allowed = _domain(original, var_sym, universe, substitutions)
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
            roots = sp.solveset(residual, var_sym, domain=universe) & allowed
            if roots.has(sp.ConditionSet, sp.Float):
                return fail("Unresolved symbolic solution set; no exact root claim.")
            step("Allowed domain", "Retain the original expression restrictions before solving.",
                 rf"{payload.variable}\in {_latex(allowed)}")
            step("Standard form", "Subtract the right side (if present) and simplify only on the allowed domain.", rf"R({payload.variable})={_latex(residual)}=0")
            for label, explanation, latex in _quadratic_teaching(residual,var_sym,universe):
                step(label,explanation,latex)
            if _small_expr(residual) and residual.is_polynomial(var_sym):
                factored = sp.factor(residual)
                if factored != residual and sp.expand(factored-residual) == 0:
                    step("Factorization", "An equivalent factorization of the residual; set the product equal to zero.", rf"{_latex(factored)}=0")
            if roots == sp.S.EmptySet:
                step("Apply the original domain", "No candidate satisfies both the equation and its original domain.", r"\emptyset")
                return response("solved", "No solution in the original allowed domain.", r"\emptyset")
            if isinstance(roots, sp.FiniteSet):
                ordered = sorted(roots, key=sp.default_sort_key)
                # Verify each candidate against the original domain and residual.
                for root in ordered:
                    if allowed.contains(root) != sp.S.true or sp.simplify(residual.subs(var_sym,root)).is_zero is not True:
                        return fail("A candidate root could not be verified against the original equation.")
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
                return response("solved", f"Found {len(ordered)} exact solution(s)." + restriction(allowed), result, exact, approx)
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
        if not complete(result) or allowed.is_subset(_domain(result,var_sym,universe,{})) is not True:
            return fail("Transformation could not preserve the original domain.")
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
        step("Algebraic transformation", "Equivalent only on the original allowed domain.",rf"{_latex(expr)}={_latex(result)}")
        if allowed != universe:
            step("Original domain", "Excluded values remain excluded even after cancellation.",rf"{payload.variable}\in {_latex(allowed)}")
        return response("solved", "Completed transformation."+restriction(allowed),_latex(result))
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
