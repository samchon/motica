import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { buildMotionTrajectoryLegs } from "./timing/buildMotionTrajectoryLegs";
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

describe("route", () => {
  const stops = route(plan, prepareRouteSample(plan));

  test("runs from 0 to the plan's length in increasing distance", () => {
    assert.equal(stops[0]!.distance, 0);
    assert.equal(stops.at(-1)!.distance, plan.length);
    for (let i = 1; i < stops.length; ++i) assert.ok(stops[i]!.distance > stops[i - 1]!.distance);
  });

  test("keeps each chord within the refinement of the turn: sagitta r (1 - cos(θ / 2))", () => {
    for (let i = 1; i < stops.length; ++i) {
      const span: number = stops[i]!.distance - stops[i - 1]!.distance;
      const from: number = stops[i - 1]!.distance;
      if (from >= 4 && stops[i]!.distance <= 4 + Math.PI) assert.ok(2 * (1 - Math.cos(span / 4)) <= FILM_REFINEMENT);
    }
  });
});
