from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_rationalized_vs_unrationalized_surd():
    res = client.post(
        "/api/v1/verify",
        json={
            "student_latex": r"\frac{1}{\sqrt{2}}",
            "target_latex": r"\frac{\sqrt{2}}{2}",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_equivalent"] is True
    assert data["feedback_type"] == "correct"


def test_trigonometric_pythagorean_equivalence():
    res = client.post(
        "/api/v1/verify",
        json={
            "student_latex": r"1 - \cos^2(x)",
            "target_latex": r"\sin^2(x)",
        },
    )
    assert res.status_code == 200
    assert res.json()["is_equivalent"] is True


def test_freshmans_dream_misconception():
    res = client.post(
        "/api/v1/verify",
        json={
            "previous_step_latex": r"(x + 3)^2",
            "student_latex": r"x^2 + 9",
            "target_latex": r"x^2 + 6x + 9",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_equivalent"] is False
    assert data["feedback_type"] == "misconception"
    assert data["misconception_code"] == "FRESHMANS_DREAM_SQUARE"
    assert data["counterexample_latex"] is not None


def test_dropped_chain_rule_factor():
    res = client.post(
        "/api/v1/verify",
        json={
            "student_latex": r"\cos(4x)",
            "target_latex": r"4\cos(4x)",
            "topic_tag": "differentiation",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_equivalent"] is False
    assert data["misconception_code"] == "DROPPED_CHAIN_RULE_FACTOR"


def test_indefinite_integral_missing_constant():
    res = client.post(
        "/api/v1/verify",
        json={
            "student_latex": r"\frac{x^3}{3}",
            "target_latex": r"\frac{x^3}{3} + C",
            "require_constant_of_integration": True,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_equivalent"] is False
    assert data["misconception_code"] == "MISSING_CONSTANT_OF_INTEGRATION"
