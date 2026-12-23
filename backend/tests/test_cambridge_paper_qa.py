#!/usr/bin/env python3
"""Automated QA gate for KuffMath Cambridge 9709 deterministic paper builders (Papers 1, 3, 4, 5)."""

from __future__ import annotations

import json
import py_compile
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
FRONTEND_EXAM_TS = REPO_ROOT / "frontend" / "src" / "engine" / "exam" / "cambridgeExam.ts"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

try:
    import sympy as sp
except ModuleNotFoundError:
    for site_pkg in sorted((BACKEND_DIR / ".venv" / "lib").glob("python*/site-packages")):
        if str(site_pkg) not in sys.path:
            sys.path.insert(0, str(site_pkg))
    import sympy as sp

from app.api.v1.cambridge_bank import (
    LEVELS,
    PAPER_SPECS,
    TOPICS_BY_MODULE,
    build_cambridge_paper,
    build_paper1,
    make_question,
)

# Conservative cross-paper / A2 term leaks that must not appear in AS Paper 1 (Pure Mathematics 1).
P1_LEAK_PATTERNS = [
    r"\bcomplex number\b",
    r"\bpartial fraction\b",
    r"\bintegration by parts\b",
    r"\bdifferential equation\b",
    r"\bnormal distribution\b",
    r"\bbinomial\b",
    r"\bcoefficient of friction\b",
    r"\bmomentum\b",
    r"\bsmooth pulley\b",
]


def check_text_safety(text: str, label: str) -> None:
    if re.search(r"<\s*script\b|on\w+\s*=|https?://", text, flags=re.I):
        raise AssertionError(f"Unsafe/external content in {label}: {text[:120]}")


def check_no_p1_leaks(text: str, label: str) -> None:
    for pat in P1_LEAK_PATTERNS:
        if re.search(pat, text, flags=re.I):
            raise AssertionError(f"Potential cross-paper/A2 leak ({pat}) in {label}: {text[:120]}")


def test_python_syntax() -> None:
    for rel in ("app/api/v1/cambridge_bank.py", "app/api/v1/generate.py"):
        py_compile.compile(str(BACKEND_DIR / rel), doraise=True)


def test_frontend_backend_exam_spec_parity() -> None:
    ts_text = FRONTEND_EXAM_TS.read_text(encoding="utf-8")
    for pid, spec in PAPER_SPECS.items():
        pattern = (
            rf"'{pid}':\s*\{{\s*topics:\s*(\d+),\s*count:\s*(\d+),\s*"
            rf"minutes:\s*(\d+),\s*officialMarks:\s*(\d+)\s*\}}"
        )
        m = re.search(pattern, ts_text)
        assert m is not None, f"Missing EXAM_SPECS entry for Paper {pid} in {FRONTEND_EXAM_TS}"
        ts_topics, ts_count, ts_minutes, ts_marks = (int(g) for g in m.groups())
        assert ts_topics == spec["topics"] == len(TOPICS_BY_MODULE[spec["module_id"]])
        assert ts_count == spec["count"]
        assert ts_minutes == spec["minutes"]
        assert ts_marks == spec["official_marks"]


def validate_paper(paper: dict) -> dict:
    pid = paper["paper_id"]
    spec = PAPER_SPECS[pid]
    module_id = spec["module_id"]
    expected_topics = set(TOPICS_BY_MODULE[module_id])
    questions = paper["questions"]

    assert paper["module_id"] == module_id
    assert paper["minutes"] == spec["minutes"]
    assert paper["official_marks"] == spec["official_marks"]
    assert paper["question_count"] == spec["count"] == len(questions)
    assert set(paper["topics_covered"]) == expected_topics

    seen_prompts: set[tuple[str, str]] = set()
    total_marks = 0

    for idx, q in enumerate(questions, start=1):
        label = f"P{pid}Q{idx}"
        topic = q["syllabus_topic_id"]
        assert q["module_id"] == module_id, f"{label}: module mismatch"
        assert topic in expected_topics, f"{label}: topic {topic} not in Paper {pid}"
        assert topic.startswith(f"{pid}."), f"{label}: topic prefix mismatch ({topic})"

        prompt_text = str(q["prompt_text"]).strip()
        prompt_latex = str(q["prompt_latex"]).strip()
        target_latex = str(q["target_latex"]).strip()
        hint_text = str(q["hint_text"]).strip()
        mark_scheme = q["mark_scheme"]

        assert prompt_text and prompt_latex and target_latex and hint_text, f"{label}: empty required field"
        assert len(target_latex) <= 500, f"{label}: target_latex too long"
        for bad in ("nan", r"\infty", "zoo"):
            assert bad not in target_latex, f"{label}: invalid symbolic target {target_latex!r}"

        key = (prompt_text, prompt_latex)
        assert key not in seen_prompts, f"{label}: duplicate prompt in paper"
        seen_prompts.add(key)

        assert isinstance(mark_scheme, list) and len(mark_scheme) >= 2, f"{label}: incomplete mark scheme"
        q_marks = sum(int(step["marks"]) for step in mark_scheme)
        assert q["total_marks"] == q_marks == 2, f"{label}: expected 2 formative marks, got {q_marks}"
        assert mark_scheme[-1]["working_latex"] == target_latex, f"{label}: final mark-scheme step != target"
        total_marks += q_marks

        check_text_safety(prompt_text, f"{label}.prompt_text")
        check_text_safety(prompt_latex, f"{label}.prompt_latex")
        check_text_safety(hint_text, f"{label}.hint_text")
        for step in mark_scheme:
            assert step["mark_code"] in {"M1", "M2", "A1", "A2", "B1", "B2"}
            check_text_safety(str(step["criterion"]), f"{label}.criterion")

        if pid == "1":
            check_no_p1_leaks(prompt_text, f"{label}.prompt_text")
            check_no_p1_leaks(hint_text, f"{label}.hint_text")

    assert paper["total_marks"] == total_marks == spec["count"] * 2
    return {
        "paper": pid,
        "questions": len(questions),
        "topics": len(paper["topics_covered"]),
        "formative_marks": total_marks,
        "official_marks": spec["official_marks"],
        "minutes": spec["minutes"],
    }


def test_all_cambridge_papers_deterministic_and_valid() -> dict[str, dict]:
    summary: dict[str, dict] = {}
    for pid in PAPER_SPECS:
        for difficulty in LEVELS:
            for seed in (9709, 2028):
                paper_a = build_cambridge_paper(pid, seed=seed, difficulty=difficulty)
                paper_b = build_cambridge_paper(pid, seed=seed, difficulty=difficulty)
                assert json.dumps(paper_a, sort_keys=True) == json.dumps(paper_b, sort_keys=True), (
                    f"Non-deterministic output for Paper {pid} ({difficulty}, seed={seed})"
                )
                stats = validate_paper(paper_a)
                if difficulty == "exam" and seed == 9709:
                    summary[f"P{pid}"] = stats
    p1 = build_paper1()
    assert json.dumps(p1, sort_keys=True) == json.dumps(build_cambridge_paper("1", seed=9709, difficulty="exam"), sort_keys=True)
    return summary


def test_independent_27_topic_answer_fixtures() -> int:
    class LowestRng:
        def randint(self, lo: int, hi: int) -> int:
            return lo

        def choice(self, items):
            return items[0]

    pairs = [(m, t) for m, ts in TOPICS_BY_MODULE.items() for t in ts]
    R = sp.Rational
    foundation = [
        -1, R(-1, 2), 1, sp.pi, 1, 42, 4, 3, 1, sp.log(2) / 2, sp.sqrt(8),
        4 * sp.exp(2), (sp.exp(2) - 1) / 2, R(3, 2), 4, 2 * sp.exp(2), sp.sqrt(8),
        10, 3, R(4, 3), 11, 2, R(21, 4), 15, R(1, 6), R(1, 4), R(1, 2),
    ]
    challenge = [
        R(4, 5), 27, -2, 5, R(4, 45), 10, 736, R(67, 3), 5, 1, R(28, 45),
        R(1, 3), 5 * (sp.exp(2) + 1) / 4, R(19, 4), R(13, 30), R(2, 11), R(7, 2),
        100 / (2 + sp.sqrt(3)), R(8, 3), R(3, 2), R(5, 3), R(49, 5), sp.sqrt(91) / 4,
        282240, R(1, 2), R(1, 2), R(1, 2) / sp.sqrt(21),
    ]
    checked = 0
    for difficulty, expected in (("foundation", foundation), ("challenge", challenge)):
        for (module, topic), exp_val in zip(pairs, expected):
            res = make_question(module, topic, difficulty, LowestRng())
            assert res["target_latex"] == sp.latex(sp.simplify(sp.sympify(exp_val))), (
                f"Fixture mismatch for {module} {topic} ({difficulty}): got {res['target_latex']}"
            )
            checked += 1
    return checked


def main() -> int:
    test_python_syntax()
    print("PASS: py_compile on cambridge_bank.py and generate.py")

    test_frontend_backend_exam_spec_parity()
    print("PASS: Frontend EXAM_SPECS and backend PAPER_SPECS match for Papers 1, 3, 4, 5")

    summary = test_all_cambridge_papers_deterministic_and_valid()
    print(f"PASS: Cambridge 9709 Paper QA passed (4 papers × 4 difficulties × 2 seeds = 32 papers): {summary}")

    checked = test_independent_27_topic_answer_fixtures()
    print(f"PASS: Independent SymPy answer fixtures verified ({checked}/54 exact checks across 27 topics)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
