import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { fastestQuadrupedTimedCues } from "./fastestQuadrupedTimedCues";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// From standing up to an even 3 m/s that holds to the end: the speed never falls.
const PLAN: AutoMovieArchetypeTrajectory.IPlan = requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 12 }],
  cruise: 3,
  acceleration: 1,
  endSpeed: 3,
}));

describe("fastestQuadrupedTimedCues", (): void => {
  test("reads the stretch's last speed while the plan only gathers pace", (): void => {
    for (const to of [1, 2, 4])
      assert.equal(fastestQuadrupedTimedCues(PLAN, 0, to), PLAN.at(PLAN.when(to)).speed, String(to));
  });

  test("reads the cruise once it is reached", (): void => {
    assert.ok(Math.abs(fastestQuadrupedTimedCues(PLAN, 0, 12) - 3) < 1e-9);
    assert.ok(Math.abs(fastestQuadrupedTimedCues(PLAN, 8, 12) - 3) < 1e-9);
  });

  test("floors a standing stretch above zero", (): void => {
    assert.equal(fastestQuadrupedTimedCues(PLAN, 0, 0), 1e-9);
  });
});
