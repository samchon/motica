import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineFilmTolerance, AutoMovieEngineQuaternion } from "@automovie/engine";

import type { IAutoMovieMotionError, IAutoMovieQuaternion } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { prepareCheckLevel } from "./prepareCheckLevel";

const about: (angle: number) => IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
const endpoint: Parameters<typeof prepareCheckLevel>[0] = { axis: "to", x: 0.3, z: 0.4 };
const check: ReturnType<typeof prepareCheckLevel> = prepareCheckLevel(endpoint);

test("admits a tilt whose rim lift over the rectangle's half-diagonal stays within the rigid tolerance", (): void => {
  // Half-diagonal 0.5 m: the rim rises 0.5 sin(tilt).
  const within: number = (Math.asin((0.9 * AutoMovieEngineFilmTolerance.RIGID) / 0.5) * 180) / Math.PI;
  assert.ok(check(about(within), 0).success);
  assert.ok(check(AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(70), 0).success);
});

test("refuses a tilt past the tolerance and an upturned rectangle on the endpoint's axis at its time", (): void => {
  const past: number = (Math.asin((1.1 * AutoMovieEngineFilmTolerance.RIGID) / 0.5) * 180) / Math.PI;
  for (const rotation of [about(past), about(180)]) {
    const refusal: IAutoMovieMotionError = readMotionFinding(check(rotation, 2));
    assert.equal(refusal.axis, "to");
    assert.equal(refusal.value, 2);
  }
});

test("refuses only an upturned rectangle of no extent", (): void => {
  const point: ReturnType<typeof prepareCheckLevel> = prepareCheckLevel({ ...endpoint, x: 0, z: 0 });
  assert.ok(point(about(80), 0).success);
  assert.equal(readMotionFinding(point(about(100), 0)).axis, "to");
});
