import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { prepareArchetypeArticulationState } from "./prepareArchetypeArticulationState";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const CRANK: IAutoMovieAffordance = {
  id: "crank",
  kind: "crank",
  frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
  extent: null,
  travel: 180,
};
/** Driven at -1/64 of the crank's degrees and back-drivable. */
const SLIDER: IAutoMovieAffordance = {
  id: "slider",
  kind: "slider",
  frame: CRANK.frame,
  extent: null,
  travel: 2,
  reverse: 2,
  follows: { type: "ratio", id: "crank", ratio: -1 / 64, reversible: true },
};
/** Driven at a quarter of the crank's degrees, and not back-drivable. */
const LEVER: IAutoMovieAffordance = {
  id: "lever",
  kind: "hinge",
  frame: CRANK.frame,
  extent: null,
  travel: 90,
  follows: { type: "ratio", id: "crank", ratio: 0.25 },
};
const BY_ID: ReadonlyMap<string, IAutoMovieAffordance> = new Map([CRANK, SLIDER, LEVER].map((a) => [a.id, a]));
const ADMIT = prepareArchetypeArticulationState("rig", BY_ID, ["crank", "slider", "lever"]);

test("back-drives a reversible follower's travel to its leader's", (): void => {
  // -45/32 m at -1/64 m per degree is 90 degrees of crank.
  assert.deepEqual([...requireArchetypeFixture(ADMIT(new Map([["slider", -45 / 32]])))], [["crank", 90]]);
  assert.deepEqual([...requireArchetypeFixture(ADMIT(new Map([["crank", 30]])))], [["crank", 30]]);
});

test("refuses a travel outside its range in the kind's unit", (): void => {
  assertArchetypeRefused(ADMIT(new Map([["crank", 181]])), {
    domain: "archetype",
    kind: "articulation",
    axis: "crank",
    value: 181,
    feasible: { kind: "range", minimum: 0, maximum: 180, unit: "degrees" },
  });
});

test("refuses an unknown articulation, listing every articulation", (): void => {
  assertArchetypeRefused(ADMIT(new Map([["door", 10]])), {
    kind: "articulation",
    axis: "articulation",
    value: "door",
    feasible: { kind: "alternatives", values: ["crank", "slider", "lever"] },
  });
});

test("refuses an input to a follower that cannot drive its leader, naming the leader", (): void => {
  assertArchetypeRefused(ADMIT(new Map([["lever", 10]])), {
    kind: "articulation",
    axis: "lever",
    feasible: { kind: "alternatives", values: ["crank"] },
  });
});

test("refuses two inputs that drive the same leader, in either order", (): void => {
  for (const state of [
    new Map([["crank", 90], ["slider", -45 / 32]]),
    new Map([["slider", -45 / 32], ["crank", 90]]),
  ])
    assertArchetypeRefused(ADMIT(state), { kind: "articulation", feasible: { kind: "alternatives", values: ["crank"] } });
});
