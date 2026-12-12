import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import type { IQuadrupedTimedRouteRoute } from "./IQuadrupedTimedRouteRoute";
import { splitQuadrupedTimedCues } from "./splitQuadrupedTimedCues";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

// 12 m straight at an even 3 m/s, four seconds long.
const TRAJECTORY: AutoMovieArchetypeTrajectory.ITrajectory = {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 12 }],
  cruise: 3,
  startSpeed: 3,
  endSpeed: 3,
};

const ROUTE: IQuadrupedTimedRouteRoute = {
  plan: requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", TRAJECTORY)),
  trajectory: TRAJECTORY,
  holds: [{ start: 1, duration: 0.5 }],
};

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: ${actual}`);
}

/** The length of a leg the split keeps straight. */
function straight(leg: AutoMovieArchetypeTrajectory.Leg | undefined, label: string): number {
  assert.ok(leg !== undefined && leg.kind === "straight", label);
  return leg.length;
}

describe("splitQuadrupedTimedCues", (): void => {
  test("splits the leg at each cue's distances and names the cued stretches", (): void => {
    const split: IQuadrupedTimedRouteRoute = requireArchetypeFixture(splitQuadrupedTimedCues(
      ROUTE,
      [
        { from: 1, to: 2, gait: "trot" },
        { from: 3, to: 4, gait: "canter", lead: "right" },
      ],
      "horse",
    ));
    const legs = split.trajectory.legs;
    assert.deepEqual(legs.map((leg) => [leg.gait, leg.lead]), [
      [undefined, undefined],
      ["trot", undefined],
      [undefined, undefined],
      ["canter", "right"],
    ]);
    legs.forEach((leg, k: number): void => near(straight(leg, `leg ${k}`), 3, `leg ${k}`));
    split.plan.legSpans.forEach((span, k: number): void => {
      near(span.from, 3 * k, `span ${k} from`);
      near(span.span, 3, `span ${k} length`);
      near(span.fastest, 3, `span ${k} fastest`);
    });
    assert.equal(split.holds, ROUTE.holds);
    assert.equal(split.plan.at, ROUTE.plan.at);
  });

  test("keeps one uncued leg without cues", (): void => {
    const split: IQuadrupedTimedRouteRoute = requireArchetypeFixture(splitQuadrupedTimedCues(ROUTE, [], "horse"));
    assert.equal(split.trajectory.legs.length, 1);
    near(straight(split.trajectory.legs[0], "leg"), 12, "leg");
  });

  test("refuses an empty, backward or overlapping cue", (): void => {
    for (const cues of [
      [{ from: 2, to: 2, gait: "trot" }],
      [{ from: 2, to: 1, gait: "trot" }],
      [{ from: 1, to: 3, gait: "trot" }, { from: 2, to: 4, gait: "walk" }],
    ] as const)
      assertArchetypeRefused(
        splitQuadrupedTimedCues(ROUTE, cues, "horse"),
        { domain: "archetype", archetype: "horse", axis: "trajectory" },
      );
  });
});
