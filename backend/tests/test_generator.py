from fastapi.testclient import TestClient
from app.main import app
from app.cas.parser import safe_parse_latex

client = TestClient(app)


def test_generate_all_eight_modules_roundtrip():
    modules = [
        "module_1_indices_surds",
        "module_2_functions_algebra",
        "module_3_coordinate_geometry",
        "module_4_trigonometry",
        "module_5_vectors_matrices",
        "module_6_complex_binomial",
        "module_7_differential_calculus",
        "module_8_integral_calculus",
    ]
    for mod in modules:
        for _ in range(5):
            res = client.post("/api/v1/generate", json={"module_id": mod})
            assert res.status_code == 200
            data = res.json()
            assert data["module_id"] == mod
            target_ltx = data["target_latex"]
            if data["require_constant_of_integration"]:
                assert "+ C" in target_ltx
                target_ltx = target_ltx.replace("+ C", "").strip()
            parsed_target = safe_parse_latex(target_ltx)
            assert parsed_target is not None


def test_intermediate_step_ledger_flow():
    res_inter = client.post(
        "/api/v1/verify",
        json={
            "previous_step_latex": "3x + 5 = 17",
            "student_latex": "3x = 12",
            "target_latex": "x = 4",
            "check_mode": "intermediate",
        },
    )
    assert res_inter.status_code == 200
    assert res_inter.json()["is_equivalent"] is True

    res_unisolated = client.post(
        "/api/v1/verify",
        json={
            "previous_step_latex": "3x + 5 = 17",
            "student_latex": "3x = 12",
            "target_latex": "x = 4",
            "check_mode": "final",
        },
    )
    assert res_unisolated.status_code == 200
    assert res_unisolated.json()["is_equivalent"] is False
    assert res_unisolated.json()["misconception_code"] == "VARIABLE_NOT_ISOLATED"


def test_generate_exam_batch():
    res = client.post(
        "/api/v1/generate/exam",
        json={
            "modules": [
                "module_1_indices_surds",
                "module_4_trigonometry",
                "module_7_differential_calculus",
                "module_8_integral_calculus",
            ]
        },
    )
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 4
    assert items[0]["module_id"] == "module_1_indices_surds"
    assert items[3]["module_id"] == "module_8_integral_calculus"

def test_generate_fourier_and_complex():
    for m in ("uni_fourier_pde", "uni_complex_analysis"):
        r = client.post("/api/v1/generate", json={"module_id": m})
        assert r.status_code == 200 and r.json()["module_id"] == m
