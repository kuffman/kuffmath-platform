import assert from "node:assert/strict";
import test from "node:test";
import {
  computeComplexLocal,
  computeFourierAndPdeLocal,
  computeMatrixLocal,
  computeMultivarLocal,
  computeOdeAndFieldLocal,
  integrateVectorStreamline,
} from "../src/curriculum/university/labs/universityMath.ts";

test("LinearAlgebra3D local engine computes det, rank, trace, and real/complex eigenvalues", () => {
  const aniso = computeMatrixLocal([
    [1.8, 0, 0],
    [0, 0.7, 0],
    [0, 0, 1.4],
  ]);
  assert.ok(Math.abs(aniso.determinant_float - 1.764) < 1e-4);
  assert.equal(aniso.rank, 3);
  assert.equal(aniso.is_invertible, true);
  assert.equal(aniso.eigenvalues.filter((e) => e.is_real).length, 3);

  const singular = computeMatrixLocal([
    [1, 0, 0.5],
    [0, 1, 0.5],
    [0, 0, 0],
  ]);
  assert.equal(singular.rank, 2);
  assert.ok(Math.abs(singular.determinant_float) < 1e-6);
  assert.equal(singular.is_invertible, false);

  const rot = computeMatrixLocal([
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ]);
  assert.ok(Math.abs(rot.determinant_float - 1) < 1e-4);
  assert.equal(rot.eigenvalues.filter((e) => e.is_real).length, 1);
  assert.equal(rot.eigenvalues.filter((e) => !e.is_real).length, 2);
});

test("Multivariable3D local engine classifies minimum, saddle, and maximum accurately", () => {
  const bowl = computeMultivarLocal("paraboloid", 0, 0);
  assert.ok(bowl.hessian_det_float > 0);
  assert.ok(bowl.grad_norm_float < 1e-9);
  assert.match(bowl.curvature_label, /Bowl Up/);

  const saddle = computeMultivarLocal("saddle", 0, 0);
  assert.ok(saddle.hessian_det_float < 0);
  assert.match(saddle.curvature_label, /Saddle/);

  const peak = computeMultivarLocal("gaussian", 0, 0);
  assert.ok(Math.abs(peak.z0_float - 2) < 1e-6);
  assert.ok(peak.hessian_det_float > 0);
  assert.match(peak.curvature_label, /Bowl Down/);
});

test("ODE & Vector Field local engine computes exact solutions, div/curl, and streamlines", () => {
  const res = computeOdeAndFieldLocal("logistic", 0, 3, "vortex");
  assert.equal(res.slope_at_ic, 0);
  assert.equal(res.divergence_at_pt, 0);
  assert.equal(res.curl_at_pt, 2);

  const circleVert = computeOdeAndFieldLocal("circle", 2, 0, "saddle_field");
  assert.equal(circleVert.slope_at_ic, null);
  assert.equal(circleVert.divergence_at_pt, 0);
  assert.equal(circleVert.curl_at_pt, 0);

  const stream = integrateVectorStreamline((x, y) => [-y, x], 1, 0, 0.05, 50);
  assert.ok(stream.length > 40);
  for (const [x, y] of stream) {
    assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-4);
  }
});

test("Fourier & PDE local engine computes true Gibbs overshoot (~0.18) and cooling/wave modes", () => {
  const sq = computeFourierAndPdeLocal("square", 15, "heat_plucked", 1.0, 0.25);
  assert.ok(sq.fourier.parseval_ratio_pct > 94);
  assert.ok(sq.fourier.max_overshoot > 0.14 && sq.fourier.max_overshoot < 0.22);
  assert.equal(sq.pde.u_current[0], 0);
  assert.equal(sq.pde.u_current.at(-1), 0);
  assert.ok(sq.pde.modal_energy < computeFourierAndPdeLocal("square", 15, "heat_plucked", 1.0, 0).pde.modal_energy);

  const tri = computeFourierAndPdeLocal("triangle", 11, "wave_plucked", 1.5, 0.4);
  assert.ok(tri.fourier.parseval_ratio_pct > 99.5);
  assert.ok(tri.fourier.max_overshoot < 0.05);
});

test("ComplexAnalysis local engine computes conformal maps without pole-crossing streaks and exact residues", () => {
  const quad = computeComplexLocal({
    map_id: "quadratic",
    x0: 1.0,
    y0: 0.5,
    grid_radius: 0.6,
    contour_id: "simple_poles_unit",
    contour_x: 0.0,
    contour_y: 0.8,
    contour_r: 1.0,
  });
  assert.equal(quad.conformal.is_holomorphic, true);
  assert.deepEqual(quad.conformal.w0, [0.75, 1.0]);
  assert.equal(quad.contour.enclosed_count, 1);
  assert.ok(Math.abs((quad.contour.integral_re ?? 0) - Math.PI) < 1e-4);
  assert.ok(Math.abs(quad.contour.integral_im ?? 1) < 1e-4);

  const inv = computeComplexLocal({
    map_id: "inversion",
    x0: 0.0,
    y0: 0.0,
    grid_radius: 0.7,
    contour_id: "trig_singularity",
    contour_x: 0.0,
    contour_y: 0.0,
    contour_r: 1.0,
  });
  assert.equal(inv.conformal.point_status, "singular");
  assert.equal(inv.conformal.w0, null);
  for (const c of inv.conformal.curves) {
    for (let i = 1; i < c.w_points.length; i++) {
      const jump = Math.hypot(
        c.w_points[i][0] - c.w_points[i - 1][0],
        c.w_points[i][1] - c.w_points[i - 1][1]
      );
      assert.ok(jump <= 4.51, `Unexpected jump across pole: ${jump}`);
    }
  }
  assert.ok(Math.abs((inv.contour.integral_im ?? 0) + Math.PI / 3) < 1e-4);
});
