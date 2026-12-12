import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { buildMotionTrajectoryLegs } from "./timing/buildMotionTrajectoryLegs";
import { prepareRouteNearest } from "./prepareRouteNearest";
import { prepareRouteSample } from "./prepareRouteSample";
import { route } from "./route";

const trajectory: IAutoMovieMotionTrajectory.ITrajectory = {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 4 }, { kind: "turn", radius: 2, angle: 90 }, { kind: "straight", length: 3 }],
  cruise: 2,
  acceleration: 1,
  deceleration: 1,
};
const result = buildMotionTrajectoryLegs(trajectory);
assert.ok(result.success);
const plan = result.value;

describe("prepareRouteNearest", () => {
  const sampleAt = prepareRouteSample(plan);
  const nearest = prepareRouteNearest(sampleAt, route(plan, sampleAt));

  test("finds a point off the first straight by its perpendicular", () => {
    const on = sampleAt(2);
    const side = { x: on.tangent.z, y: 0, z: -on.tangent.x };
    const found = nearest({ x: on.point.x + 1.5 * side.x, y: 0, z: on.point.z + 1.5 * side.z });
    assert.ok(Math.abs(found.distance - 2) < 1e-9);
    assert.ok(Math.abs(found.gap - 1.5) < 1e-9);
  });

  test("lands within the refinement of a point on the turn", () => {
    const on = sampleAt(4 + 1);
    const found = nearest(on.point);
    assert.ok(found.gap <= FILM_REFINEMENT);
    assert.ok(Math.abs(found.distance - 5) < 0.01);
  });

  test("clamps to the start for a point behind it", () => {
    const start = sampleAt(0);
    const found = nearest({ x: start.point.x - 2 * start.tangent.x, y: 0, z: start.point.z - 2 * start.tangent.z });
    assert.equal(found.distance, 0);
    assert.ok(Math.abs(found.gap - 2) < 1e-9);
  });
});
