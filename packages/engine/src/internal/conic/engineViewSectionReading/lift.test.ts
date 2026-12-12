import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieConicArcField } from "@automovie/interface";

import { lift } from "./lift";

const phi: number = 0.6;
const c: number = Math.cos(phi);
const s: number = Math.sin(phi);

test("reads a growing circle's radius derivative", (): void => {
  // The point (2 + s)(cos phi, sin phi) at a fixed material clock.
  const reading: IAutoMovieConicArcField.IReading = {
    point: [[2 * c, c, 0, 0, 0, 0], [2 * s, s, 0, 0, 0, 0]],
    tangent: [[-s, 0, 0], [c, 0, 0]],
    radial: [2, 0, 0],
    logCurvature: Math.log(0.5),
  };
  const lifted = lift(reading);
  if (!lifted.success) return assert.fail(lifted.errors[0]?.reason);
  const expected: number[] = [2, 1, 0, 0, 0, 0];
  for (let i: number = 0; i < 6; i++) assert.ok(Math.abs(lifted.value[i]! - expected[i]!) < 1e-15, `${i}`);
});

test("removes a material clock that slides along a fixed circle", (): void => {
  // The point 2 (cos(phi + s), sin(phi + s)): the shape does not change, so every station derivative vanishes.
  const reading: IAutoMovieConicArcField.IReading = {
    point: [[2 * c, -2 * s, 0, -2 * c, 0, 0], [2 * s, 2 * c, 0, -2 * s, 0, 0]],
    tangent: [[-s, -c, 0], [c, -s, 0]],
    radial: [2, 0, 0],
    logCurvature: Math.log(0.5),
  };
  const lifted = lift(reading);
  if (!lifted.success) return assert.fail(lifted.errors[0]?.reason);
  for (const i of [1, 3, 4]) assert.ok(Math.abs(lifted.value[i]!) < 1e-15, `${i}: ${lifted.value[i]}`);
});

test("refuses a tangent that turns the ray inward", (): void => {
  const lifted = lift({
    point: [[2 * c, 0, 0, 0, 0, 0], [2 * s, 0, 0, 0, 0, 0]],
    tangent: [[s, 0, 0], [-c, 0, 0]],
    radial: [2, 0, 0],
    logCurvature: Math.log(0.5),
  });
  assert.equal(lifted.success, false);
});
