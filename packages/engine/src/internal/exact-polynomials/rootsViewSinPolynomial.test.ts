import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { rootsViewSinPolynomial } from "./rootsViewSinPolynomial";

describe("rootsViewSinPolynomial", () => {
  test("finds where a sine crosses a constant", () => {
    // sin(pi t) = 1/2 at t = 1/6 and 5/6.
    const result: IAutoMovieResult<number[], IAutoMovieGeometryError, null> = rootsViewSinPolynomial(
      [-0.5],
      0,
      Math.PI,
      1,
    );
    assert.ok(result.success);
    if (!result.success) return;
    assert.equal(result.value.length, 2);
    assert.ok(Math.abs(result.value[0]! - 1 / 6) <= 1e-12);
    assert.ok(Math.abs(result.value[1]! - 5 / 6) <= 1e-12);
  });

  test("keeps only roots inside the requested subinterval", () => {
    const result: IAutoMovieResult<number[], IAutoMovieGeometryError, null> = rootsViewSinPolynomial(
      [-0.5],
      0,
      Math.PI,
      1,
      [0.5, 1],
    );
    assert.ok(result.success && result.value.length === 1);
  });

  test("falls back to the polynomial roots without a sine", () => {
    const result: IAutoMovieResult<number[], IAutoMovieGeometryError, null> = rootsViewSinPolynomial(
      [-0.25, 1],
      0,
      1,
      0,
    );
    assert.deepEqual(result, { success: true, value: [0.25] });
  });

  test("rejects an angular range outside [0, pi] or an empty interval", () => {
    for (const [offset, span, interval] of [
      [0, 0, [0, 1]],
      [-0.1, 1, [0, 1]],
      [1, 3, [0, 1]],
      [0, 1, [0.5, 0.5]],
    ] as [number, number, [number, number]][])
      assert.equal(
        rootsViewSinPolynomial([1], offset, span, 1, interval).success,
        false,
      );
  });
});
