import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import type { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { prepareArticulationArchetype } from "./prepareArticulationArchetype";

const ROUNDING: number = 128 * Number.EPSILON;
const CRANK: IAutoMovieAffordance = {
  id: "crank",
  kind: "crank",
  frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
  extent: null,
  travel: 180,
};
/** A slider driven at -1/64 of the crank's degrees, back-drivable. */
const SLIDER: IAutoMovieAffordance = {
  id: "slider",
  kind: "slider",
  frame: CRANK.frame,
  extent: null,
  travel: 2,
  reverse: 2,
  follows: { type: "ratio", id: "crank", ratio: -1 / 64, reversible: true },
};
/** A pedal 2 m out and 1 m up on the crank. */
const PEDAL: IAutoMovieAffordance = {
  id: "pedal",
  kind: "pedal",
  frame: AutoMovieArchetypeFrame.upright({ x: 2, y: 1, z: 0 }),
  extent: null,
  travel: 0.5,
  rides: "crank",
};

describe("prepareArticulationArchetype", (): void => {
  test("back-drives the crank from its follower and carries the pedal upright", (): void => {
    const project = prepareArticulationArchetype("sample", { parts: [], affordances: [PEDAL, SLIDER, CRANK] });
    // -45/32 of slider travel at -1/64 per degree is 90 degrees of crank.
    const pose: AutoMovieArchetypeArticulation.IProjection = requireArchetypeFixture(
      project(new Map([["slider", -45 / 32], ["pedal", 0.25]])),
    );
    assert.equal(pose.travels.get("crank"), 90);
    assert.equal(pose.travels.get("slider"), -45 / 32);
    const frame = pose.frame("pedal");
    assert.ok(frame);
    // The crank turns about its frame's +Y: (2, 1, 0) turned 90 degrees is (0, 1, -2),
    // and the pedal's own 0.25 of travel presses it down its -Y to y = 0.75.
    assert.ok(Math.hypot(frame.translation.x, frame.translation.y - 0.75, frame.translation.z + 2) <= ROUNDING);
    const { x, y, z, w } = frame.rotation;
    assert.ok(Math.hypot(x, y, z, Math.abs(w) - 1) <= ROUNDING);
  });

  test("leaves every affordance at rest without inputs", (): void => {
    const project = prepareArticulationArchetype("sample", { parts: [], affordances: [PEDAL, SLIDER, CRANK] });
    assert.deepEqual(requireArchetypeFixture(project(new Map())).frame("pedal"), PEDAL.frame);
  });

  test("refuses two authored inputs to one coupled degree", (): void => {
    const project = prepareArticulationArchetype("sample", { parts: [], affordances: [SLIDER, CRANK] });
    assertArchetypeRefused(project(new Map([["crank", 90], ["slider", -45 / 32]])), {
      kind: "articulation",
      axis: "slider",
    });
  });

  test("hands out motions a caller may edit without moving later reads", (): void => {
    const project = prepareArticulationArchetype("sample", { parts: [], affordances: [PEDAL, CRANK] });
    const pose: AutoMovieArchetypeArticulation.IProjection = requireArchetypeFixture(
      project(new Map([["crank", 90]])),
    );
    const before = pose.frame("pedal")!;
    const translation = { ...before.translation };
    pose.motion(PEDAL).translation.x += 1;
    assert.deepEqual(pose.frame("pedal")!.translation, translation);
  });
});
