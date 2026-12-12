import { readGeometryFailureReason } from "../../geometry-result/readGeometryFailureReason";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieConicFieldJet, IAutoMovieViewChain } from "@automovie/interface";

import { jets } from "./jets";

const E: number = Math.SQRT2 - 1;
const constant = (value: number): IAutoMovieConicFieldJet.IJet => [value, 0, 0, 0, 0, 0];
// The ellipse chain whose first semi-axis is 3 + s.
const input: IAutoMovieViewChain.IFieldInput = {
  points: [
    [[3, 1, 0, 0, 0, 0], constant(0)],
    [constant(0), constant(2)],
    [[-3, -1, 0, 0, 0, 0], constant(0)],
    [constant(0), constant(-2)],
  ],
  tangents: [
    [constant(0), constant(1)],
    [constant(-1), constant(0)],
    [constant(0), constant(-1)],
    [constant(1), constant(0)],
  ],
  shoulders: [constant(E), constant(E), constant(E), constant(E)],
};
const R = (s: number, phi: number): number => ((3 + s) * 2) / Math.hypot(2 * Math.cos(phi), (3 + s) * Math.sin(phi));

test("reads the radius Hessian over station and phase", (): void => {
  const made = jets(input);
  if (!made.success) return assert.fail(readGeometryFailureReason(made));
  const h: number = 1e-4;
  for (const phi of [0.3, 1, 2.2, 4.4]) {
    const reading = made.value(phi)!;
    const expected: number[] = [
      R(0, phi),
      (R(h, phi) - R(-h, phi)) / (2 * h),
      (R(0, phi + h) - R(0, phi - h)) / (2 * h),
      (R(h, phi) - 2 * R(0, phi) + R(-h, phi)) / (h * h),
      (R(h, phi + h) - R(h, phi - h) - R(-h, phi + h) + R(-h, phi - h)) / (4 * h * h),
      (R(0, phi + h) - 2 * R(0, phi) + R(0, phi - h)) / (h * h),
    ];
    assert.ok(Math.abs(reading.radial[0] - expected[0]!) < 1e-14);
    for (let i: number = 1; i < 6; i++)
      assert.ok(Math.abs(reading.radial[i]! - expected[i]!) < 1e-5, `${phi} [${i}]: ${reading.radial[i]} vs ${expected[i]}`);
  }
});

test("returns the chain fault instead of a reader", (): void => {
  const made = jets({ ...input, shoulders: [constant(1), constant(E), constant(E), constant(E)] });
  assert.equal(made.success, false);
});
