"""KMT-M0 observations only. Run from backend with PYTHONPATH=. in a disposable process."""
import json
import threading
from unittest.mock import patch

from fastapi.testclient import TestClient
from app.api.v1 import verify
from app.main import app


def observe():
    observations = {}
    with TestClient(app) as client:
        def post(path, **payload):
            response = client.post("/api/v1/" + path, json=payload)
            response.raise_for_status()
            return response.json()

        # Spy delegates to the original implementation. The difference at x=1 is exact.
        with sampling_spy() as sampling:
            result = post("verify", student_latex=r"\frac{x}{100000000}", target_latex="0")
            observations["CAS-01"] = dict(accepted=result["is_equivalent"],
                                          sampled=sampling.call_count,
                                          parsed=result["normalized_student_latex"])
        for label, left, right in [
            ("CAS-02", r"\frac{x^2-1}{x-1}", "x+1"),
            ("CAS-02 equation", r"\frac{x^2-1}{x-1}=2", "x+1=2"),
            ("control", "x+1", "x+2"),
        ]:
            result = post("verify", student_latex=left, target_latex=right)
            observations[label] = dict(accepted=result["is_equivalent"],
                                       parsed=result["normalized_student_latex"])
        for x in (0, 0.02, 1):
            data = post("complex/analyze", map_id="inversion", x0=x, y0=0,
                        contour_id="simple_poles_unit", contour_x=0, contour_y=0.5,
                        contour_r=0.5)
            values = data["conformal"]
            observations[f"CA-01 x={x}"] = {
                k: values[k] for k in ("w0", "f_prime_val", "is_holomorphic", "cr_verdict")
            }
        contour = data["contour"]
        observations["CA-02"] = {k: contour[k] for k in
                                 ("enclosed_count", "integral_re", "integral_im", "integral_latex")}

        # Keep the actual dispatch/cancellation path. Substitute only finite, inert work.
        started, release, finished = (threading.Event() for _ in range(3))

        def bounded_stub(_):
            started.set()
            release.wait(2)
            finished.set()

        with patch.object(verify, "_evaluate_step_sync", bounded_stub), \
                patch.object(verify.settings, "CAS_TIMEOUT_SECONDS", 0.15):
            try:
                response = client.post("/api/v1/verify", json={"student_latex":"1","target_latex":"1"})
                obs = dict(http=response.status_code, started=started.is_set(),
                           finished_at_response=finished.is_set())
            finally:
                release.set()
            obs["finished_after_release"] = finished.wait(2)
            observations["SEC-01"] = obs
    return observations


def sampling_spy():
    from app.cas import equivalence
    return patch.object(equivalence, "_numeric_spot_check", wraps=equivalence._numeric_spot_check)


if __name__ == "__main__":
    print(json.dumps(observe(), indent=2, ensure_ascii=False, allow_nan=False))
