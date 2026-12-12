import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieCubicCriticalParameters,
} from "@automovie/interface";

import { findRecoveryCubicCriticalParameters } from "./findRecoveryCubicCriticalParameters";

describe("findRecoveryCubicCriticalParameters", (): void => {
  test("preserves roots across parameter and geometric frames", (): void => {
    // The analytic cubic (u, (u - 1/3)³) has curvature numerator 6(u - 1/3).
    const alpha: number = 1 / 3;
    const controls: IAutoMovieCubicCriticalParameters.IControls = { start: [0, -1 / 27], firstControl: [1 / 3, 2 / 27], secondControl: [2 / 3, -4 / 27], end: [1, 8 / 27] };
    const before: string = JSON.stringify(controls);
    const critical: IAutoMovieCubicCriticalParameters = findRecoveryCubicCriticalParameters(controls);
    assert.equal(critical.zeroCurvature.length, 1, "one regular inflection");
    assert.ok(nclose(critical.zeroCurvature[0]!, alpha, 1e-12), "nondyadic analytic root");
    assert.equal(critical.stationary.length, 0, "regular cubic not stationary");

    /** Map all four coefficients without changing parameterization. */
    function transform(point: Readonly<AutoMovieVector2Tuple>, mode: number): Readonly<AutoMovieVector2Tuple> {
      return mode === 0
        ? [-point[1] + 2000, point[0] - 1000]
        : mode === 1
          ? [5 * point[0], 5 * point[1]]
          : [point[0], -point[1]];
    }
    for (const mode of [0, 1, 2]) {
      const transformed: IAutoMovieCubicCriticalParameters = findRecoveryCubicCriticalParameters({ start: transform(controls.start, mode), firstControl: transform(controls.firstControl, mode), secondControl: transform(controls.secondControl, mode), end: transform(controls.end, mode) });
      assert.ok(
        transformed.zeroCurvature.some((t: number): boolean => nclose(t, alpha, 1e-10)),
        "critical root frame invariance",
      );
      assert.ok(
        transformed.breaks.every(
          (t: number, i: number): boolean =>
            t > 0 && t < 1 && (i === 0 || t > transformed.breaks[i - 1]!),
        ),
        "critical candidates strictly interior and sorted",
      );
    }
    assert.equal(JSON.stringify(controls), before, "source controls unchanged");
  });

  test("separates an arch extremum, a cusp's double root and a line's continuum", (): void => {
    const arch: IAutoMovieCubicCriticalParameters = findRecoveryCubicCriticalParameters({ start: [-2 / 3, 1 / 2], firstControl: [-2 / 3, -1 / 6], secondControl: [2 / 3, -1 / 6], end: [2 / 3, 1 / 2] });
    assert.equal(arch.zeroCurvature.length, 0, "arch regular curvature");
    assert.ok(arch.affineCritical.some((t: number): boolean => nclose(t, 0.5, 1e-12)), "arch affine extremum");
    const cusp: IAutoMovieCubicCriticalParameters = findRecoveryCubicCriticalParameters({ start: [-1 / 24, 1 / 8], firstControl: [1 / 24, -1 / 24], secondControl: [-1 / 24, -1 / 24], end: [1 / 24, 1 / 8] });
    assert.ok(cusp.zeroCurvature.some((t: number): boolean => nclose(t, 0.5, 1e-12)), "double curvature root retained");
    assert.ok(cusp.stationary.some((t: number): boolean => nclose(t, 0.5, 1e-12)), "stationary velocity root retained");
    const line: IAutoMovieCubicCriticalParameters = findRecoveryCubicCriticalParameters({ start: [0, 0], firstControl: [1, 1], secondControl: [2, 2], end: [3, 3] });
    assert.equal(line.collinear, true, "line curvature continuum");
    assert.equal(line.zeroCurvature.length, 0, "line no isolated curvature roots");
    assert.equal(line.stationary.length, 0, "line no stationary source");
  });

  test("distinguishes constant, straight, inflected, and cusped cubics", (): void => {
    // The S-curve has a linear curvature numerator with root 1/2. The cusp
    // has both velocity components zero at 1/2.
    const lead: string =
      "Critical parameters are binary64 polynomial-root candidates, not certified real-root enclosures; close multiple roots may remain unresolved.";
    assertParameters(
      findRecoveryCubicCriticalParameters({ start: [2, 2], firstControl: [2, 2], secondControl: [2, 2], end: [2, 2] }),
      {
        breaks: [],
        zeroCurvature: [],
        affineCritical: [],
        stationary: [],
        collinear: true,
        diagnostics: ["Constant cubic: every parameter is stationary; no isolated critical parameters exist."],
      },
      "constant cubic",
    );
    const line: IAutoMovieCubicCriticalParameters = findRecoveryCubicCriticalParameters({ start: [0, 0], firstControl: [1, 0], secondControl: [2, 0], end: [3, 0] });
    assert.equal(line.breaks.length, 0, "straight line has no isolated break");
    assert.equal(line.collinear, true, "straight line is collinear");
    assert.equal(line.diagnostics.length, 2, "straight line diagnostics");
    assertParameters(
      findRecoveryCubicCriticalParameters({ start: [0, 0], firstControl: [1, 1], secondControl: [2, -1], end: [3, 0] }),
      { breaks: [0.5], zeroCurvature: [0.5], affineCritical: [], stationary: [], collinear: false, diagnostics: [lead] },
      "S-curve",
    );
    assertParameters(
      findRecoveryCubicCriticalParameters({ start: [0, 0], firstControl: [1, 1], secondControl: [0, 1], end: [1, 0] }),
      { breaks: [0.5], zeroCurvature: [0.5], affineCritical: [0.5], stationary: [0.5], collinear: false, diagnostics: [lead] },
      "cusp",
    );
  });

  test("finds the isolated common velocity root even when curvature is identically zero", (): void => {
    // The x-coordinate is 3u(1-u), so dx/du vanishes at u = 1/2.
    const result = findRecoveryCubicCriticalParameters({ start: [0, 0], firstControl: [1, 0], secondControl: [1, 0], end: [0, 0] });
    assert.equal(result.collinear, true);
    assert.deepEqual(result.breaks, [0.5]);
    assert.deepEqual(result.stationary, [0.5]);
    assert.deepEqual(result.zeroCurvature, []);
  });

  function assertParameters(
    actual: IAutoMovieCubicCriticalParameters,
    expected: IAutoMovieCubicCriticalParameters,
    label: string,
  ): void {
    // Both nonempty reference roots are dyadic. Allow rounding near t = 1/2.
    const tolerance: number = 1e-14;
    for (const key of ["breaks", "zeroCurvature", "affineCritical", "stationary"] as const) {
      assert.equal(actual[key].length, expected[key].length, `${label}: ${key} count`);
      expected[key].forEach((value: number, i: number): void => {
        assert.ok(nclose(actual[key][i]!, value, tolerance), `${label}: ${key}[${i}]`);
      });
    }
    assert.equal(actual.collinear, expected.collinear, `${label}: collinearity`);
    assert.deepEqual(actual.diagnostics, expected.diagnostics, `${label}: diagnostics`);
  }
});
