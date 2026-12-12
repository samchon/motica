import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeArticulation } from "../../core/AutoMovieArchetypeArticulation";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { prepareModelArticulation } from "./prepareModelArticulation";
import { prepareProjectionArticulation } from "./prepareProjectionArticulation";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 128 * Number.EPSILON;
/** A door hinge at (1, 0, 0) turning about its frame's +Y. */
const HINGE: IAutoMovieAffordance = {
  id: "hinge",
  kind: "hinge",
  frame: AutoMovieArchetypeFrame.upright({ x: 1, y: 0, z: 0 }),
  extent: null,
  travel: 120,
};
const KNOCKER: IAutoMovieAffordance = {
  id: "knocker",
  kind: "handle",
  frame: AutoMovieArchetypeFrame.upright({ x: 2, y: 1, z: 0 }),
  extent: null,
  rides: "hinge",
};
const REST: AutoMovieArchetypeArticulation.IPosed = { parts: [], affordances: [HINGE, KNOCKER] };
const PROJECT = prepareProjectionArticulation(REST, prepareModelArticulation("door", REST));

test("moves each contact's rest frame by its articulation's motion", (): void => {
  const projection = requireArchetypeFixture(PROJECT(new Map([["hinge", 90]])));
  assert.equal(projection.travels.get("hinge"), 90);
  const frame = projection.frame("knocker");
  assert.ok(frame);
  // The knocker 1 m out along +X from the hinge swings to 1 m along -Z of it.
  assert.ok(Math.hypot(frame.translation.x - 1, frame.translation.y - 1, frame.translation.z + 1) <= ROUNDING);
});

test("reads no frame for a contact the model lacks", (): void => {
  assert.equal(requireArchetypeFixture(PROJECT(new Map())).frame("bell"), undefined);
});

test("hands out a motion copy a caller may edit without moving later reads", (): void => {
  const projection = requireArchetypeFixture(PROJECT(new Map([["hinge", 90]])));
  const before = projection.frame("knocker");
  assert.ok(before);
  projection.motion(KNOCKER).translation.x += 5;
  assert.deepEqual(projection.frame("knocker"), before);
});
