import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { prepareVector } from "./prepareVector";

describe("prepareVector", () => {
  test("moves along the stop-to-stop quintic and publishes a box and speed bounds", () => {
    const curve = accept(prepareVector([
      { type: "stop", time: 3, value: xyz(-2, 3, 2) },
      { type: "stop", time: 5, value: xyz(1, -1, 14) },
    ]));
    const { box, speedBound } = curve.segments[0]!;
    assert.deepEqual(box, { low: xyz(-2, -1, 2), high: xyz(1, 3, 14) });
    assert.equal(speedBound, 65 / 2);
    assert.equal(curve.peak(0), 195 / 16);
    // One quarter through a minimum-jerk span has traveled 53/512 of its chord.
    const fraction = 53 / 512;
    assert.deepEqual(curve.at(3.5), xyz(-2 + 3 * fraction, 3 - 4 * fraction, 2 + 12 * fraction));
    assert.deepEqual(curve.rateBefore(5), xyz(0, 0));
  });

  test("rounds a constant-speed certificate outward", () => {
    const rate = xyz(1, 1, 1);
    const curve = accept(prepareVector([
      { type: "velocity", time: 0, value: xyz(0, 0), velocity: rate },
      { type: "velocity", time: 1, value: rate, velocity: rate },
    ]));
    // This binary64 value is the first represented value above sqrt(3).
    assert.ok(curve.segments[0]!.speedBound >= 7800463371553963 / 2 ** 52);
  });

  test("finds peak speed across stationary roots and extreme axis scales", () => {
    for (const factor of [1, 2 ** 600, 2 ** -600]) {
      const peak = vectorPeak(
        xyz(-14 * factor, -14 * factor),
        xyz(-3.5 * factor, -20.5 * factor),
        xyz(-20.5 * factor, -3.5 * factor),
      );
      close(peak / factor, 15 * Math.SQRT2, 2 ** -40 * 15 * Math.SQRT2);
    }
    for (const perturbation of [0, 2 ** -30, -(2 ** -30)])
      close(vectorPeak(xyz(-53 / 4, 9 + perturbation), xyz(-57 / 4, 3), xyz(-33 / 4, 15)),
        Math.sqrt(4689) / 4, 2e-11);
    for (const [value, from, to, expected] of [
      [xyz(1, 0), xyz(3, 0), xyz(3, 0), 3],
      [xyz(3, 4), xyz(3, 4), xyz(3, 4), 5],
      [xyz(1, 0), xyz(0, 0), xyz(3, 0), 3],
    ] as const)
      assert.equal(vectorPeak(value, from, to), expected);
  });

  test("keeps axis samples and certificates when peak estimation is disabled", () => {
    const curve = accept(prepareVector([
      { type: "velocity", time: 0, value: xyz(0, 0), velocity: xyz(1, 3) },
      { type: "velocity", time: 1, value: xyz(2, 2), velocity: xyz(3, 1) },
    ], { peak: false }));
    assert.equal(curve.peak(0), undefined);
    const { value, rate } = curve.sample(0.5);
    assertVector(value, xyz(0.75, 1.25), 1e-14);
    assertVector(rate, xyz(2, 2), 1e-14);
    const { box, speedBound } = curve.segments[0]!;
    assert.deepEqual(box, { low: xyz(0, 0), high: xyz(2, 2) });
    assert.ok(speedBound >= Math.sqrt(10));
    close(speedBound, Math.sqrt(10), 1e-14);
  });

  test("refuses an unrepresentable certificate and a nonzero tangent on a flat axis", () => {
    const overflow = prepareVector([
      { type: "stop", time: 0, value: xyz(0, 0) },
      { type: "stop", time: Number.MIN_VALUE, value: xyz(1, 0) },
    ], { peak: false });
    assert.ok(!overflow.success);
    assert.equal(overflow.type, "domain");
    assert.equal(overflow.axis, "keys[1].value");
    const flat = prepareVector([
      { type: "velocity", time: 1, value: xyz(0, 0), velocity: xyz(1, 3) },
      { type: "stop", time: 2, value: xyz(1, 0, 1) },
    ]);
    assert.ok(!flat.success);
    assert.equal(flat.type, "velocity");
    assert.equal(flat.axis, "keys[0].velocity.y");
    assert.equal(flat.value, 3);
    assert.equal(flat.feasible?.minimum, 0);
    assert.equal(flat.feasible?.maximum, 0);
  });
});


function accept<T>(
  result: IAutoMovieResult.ISuccess<T, never> | IKernelRefusal,
): T {
  assert.ok(result.success);
  return result.value;
}

function assertVector(
  value: IAutoMovieVector3 | undefined,
  expected: IAutoMovieVector3,
  tolerance = 2e-12,
): void {
  assert.ok(value !== undefined);
  close(value.x, expected.x, tolerance);
  close(value.y, expected.y, tolerance);
  close(value.z, expected.z, tolerance);
}

function close(actual: number | undefined, expected: number, tolerance = 1e-12): void {
  assert.ok(actual !== undefined && Math.abs(actual - expected) <= tolerance,
    `expected ${actual} within ${tolerance} of ${expected}`);
}

function xyz(x: number, y: number, z = 0): IAutoMovieVector3 {
  return { x, y, z };
}

function vectorPeak(value: IAutoMovieVector3, from: IAutoMovieVector3, to: IAutoMovieVector3): number {
  const curve = accept(prepareVector([
    { type: "velocity", time: 0, value: xyz(0, 0), velocity: from },
    { type: "velocity", time: 1, value, velocity: to },
  ]));
  const peak = curve.peak(0);
  assert.ok(peak !== undefined);
  return peak;
}
