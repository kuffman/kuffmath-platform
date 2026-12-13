from __future__ import annotations

import re

import sympy as sp
from sympy.parsing.latex import LaTeXParsingError, parse_latex

MAX_LATEX_LENGTH = 500
FORBIDDEN_COMMANDS = (
    r"\input",
    r"\include",
    r"\write",
    r"\read",
    r"\openout",
    r"\openin",
    r"\catcode",
    r"\def",
    r"\let",
)


class MathParseError(ValueError):
    """Raised when student or target LaTeX cannot be safely parsed."""


def normalize_mathlive_latex(raw_latex: str) -> str:
    text = raw_latex.strip()
    if not text:
        raise MathParseError("Empty mathematical expression.")
    if len(text) > MAX_LATEX_LENGTH:
        raise MathParseError(f"Expression exceeds maximum length of {MAX_LATEX_LENGTH} characters.")

    lowered = text.lower()
    for cmd in FORBIDDEN_COMMANDS:
        if cmd in lowered:
            raise MathParseError(f"Unsupported LaTeX command: {cmd}")

    replacements = [
        (r"\left(", "("),
        (r"\right)", ")"),
        (r"\left[", "["),
        (r"\right]", "]"),
        (r"\left|", "|"),
        (r"\right|", "|"),
        (r"\dfrac", r"\frac"),
        (r"\tfrac", r"\frac"),
        (r"\exponentialE", "e"),
        (r"\imaginaryI", "i"),
        (r"\cdot", " * "),
        (r"\times", " * "),
        (r"\,", " "),
        (r"\;", " "),
        (r"\!", ""),
    ]
    for old, new in replacements:
        text = text.replace(old, new)

    return re.sub(r"\s+", " ", text).strip()


def safe_parse_latex(raw_latex: str) -> sp.Basic:
    cleaned = normalize_mathlive_latex(raw_latex)
    try:
        # Keep both sides, even for tautologies. ANTLR may otherwise reduce
        # an Equality to a Boolean and erase its original exclusions.
        def exact_decimal(match):
            value = sp.Rational(match.group())
            return rf"(\frac{{{value.p}}}{{{value.q}}})"

        # In school algebra x(x−1) denotes multiplication. Preserve f(x),
        # y(x) and named functions, whose meaning cannot be inferred here.
        cleaned = re.sub(r"(?<![a-zA-Z\\])([xyz])\s*(?=\(\s*\1(?![a-zA-Z]))", r"\1*", cleaned)
        parts = cleaned.split("=")
        if len(parts) > 2 or not all(p.strip() for p in parts):
            raise MathParseError("Expected a single expression or equation.")
        sides = [parse_latex(re.sub(r"\d+\.\d+", exact_decimal, p.strip()), strict=True)
                 for p in parts]
        parsed = sp.Eq(*sides, evaluate=False) if len(sides) == 2 else sides[0]
    except (LaTeXParsingError, Exception) as exc:
        raise MathParseError(f"Could not parse mathematical syntax: {exc}") from exc

    if parsed is None:
        raise MathParseError("Parsed result is empty.")
    return parsed
