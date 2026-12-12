import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import { authoredQuadrupedLocomotion } from "./authoredQuadrupedLocomotion";

const POSE: AutoMovieArchetypeQuadrupedGait.IGait = {
  rows: [{ speed: 1, stride: 1, deviation: 0.1, stance: 0.6 }],
  phases: { leftFore: 0, rightFore: 0.5, leftHind: 0.75, rightHind: 0.25 },
  bob: 0.02,
  nod: { range: 0.1, timing: "lead" },
  fold: { fore: 0.3, hind: 0.2 },
  lift: { fore: 0.1, hind: 0.05 },
};

const PACE: AutoMovieArchetypeQuadrupedGait.IGait["phases"] = {
  leftFore: 0,
  rightFore: 0.5,
  leftHind: 0,
  rightHind: 0.5,
};

describe("authoredQuadrupedLocomotion", (): void => {
  test("turns each clock into a row without spread and changes in at the first speed", (): void => {
    const gait: AutoMovieArchetypeQuadrupedGait.IGait = requireArchetypeFixture(authoredQuadrupedLocomotion(
      [
        { speed: 3, stride: 0.75, foreStance: 0.25, hindStance: 0.3 },
        { speed: 4, stride: 0.7, foreStance: 0.2, hindStance: 0.25 },
      ],
      PACE,
      POSE,
      "pace",
    ));
    assert.deepEqual(gait.rows, [
      { speed: 3, stride: 0.75, deviation: 0, stance: 0.25, hindStance: 0.3 },
      { speed: 4, stride: 0.7, deviation: 0, stance: 0.2, hindStance: 0.25 },
    ]);
    assert.equal(gait.phases, PACE);
    assert.deepEqual(gait.change, { type: "speed", speed: 3 });
  });

  test("keeps the construction pose of the gait it borrows", (): void => {
    const gait: AutoMovieArchetypeQuadrupedGait.IGait = requireArchetypeFixture(authoredQuadrupedLocomotion(
      [{ speed: 3, stride: 0.75, foreStance: 0.25, hindStance: 0.3 }],
      PACE,
      POSE,
      "pace",
    ));
    assert.equal(gait.bob, POSE.bob);
    assert.equal(gait.nod, POSE.nod);
    assert.equal(gait.fold, POSE.fold);
    assert.equal(gait.lift, POSE.lift);
  });

  test("refuses no clocks and a nonpositive hind stance", (): void => {
    for (const [label, clocks, axis] of [
      ["no clocks", [], "pace.rows"],
      ["a zero hind stance", [{ speed: 3, stride: 0.75, foreStance: 0.25, hindStance: 0 }], "pace.rows[0].hindStance"],
    ] as const)
      assertArchetypeRefused(authoredQuadrupedLocomotion(clocks, PACE, POSE, "pace"), { axis }, label);
  });
});
