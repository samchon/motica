import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance } from "@automovie/interface";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { prepareModelArticulation } from "./prepareModelArticulation";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 128 * Number.EPSILON;
const CRANK: IAutoMovieAffordance = {
  id: "crank",
  kind: "crank",
  frame: AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: 0 }),
  extent: null,
  travel: 180,
  parts: ["arm"],
};
/** Driven at a quarter of the crank's degrees. */
const LEVER: IAutoMovieAffordance = {
  id: "lever",
  kind: "hinge",
  frame: CRANK.frame,
  extent: null,
  travel: 30,
  follows: { type: "ratio", id: "crank", ratio: 0.25 },
};
/** A pedal 2 m out and 1 m up on the crank, which the crank carries upright. */
const PEDAL: IAutoMovieAffordance = {
  id: "pedal",
  kind: "pedal",
  frame: AutoMovieArchetypeFrame.upright({ x: 2, y: 1, z: 0 }),
  extent: null,
  travel: 0.5,
  rides: "crank",
};
/** A grip on the arm part, which the crank's part list carries. */
const GRIP: IAutoMovieAffordance = {
  id: "grip",
  kind: "handle",
  frame: AutoMovieArchetypeFrame.upright({ x: 1, y: 0, z: 0 }),
  extent: null,
  materialPart: "arm",
};
const MODEL = prepareModelArticulation("rig", { parts: [], affordances: [CRANK, LEVER, PEDAL, GRIP] });

test("indexes each contact by place and each carried part by the articulation that drives it", (): void => {
  assert.deepEqual([...MODEL.byId], [["crank", 0], ["lever", 1], ["pedal", 2], ["grip", 3]]);
  assert.deepEqual([...MODEL.partOwners], [["arm", { place: 0, drive: 0 }]]);
});

test("derives a follower's travel from its leader's", (): void => {
  const posed = requireArchetypeFixture(MODEL.project(new Map([["crank", 80]])));
  assert.equal(posed.travels.get("crank"), 80);
  assert.equal(posed.travels.get("lever"), 20);
  // Without input, every leader rests at zero and so does its follower.
  assert.equal(requireArchetypeFixture(MODEL.project(new Map())).travels.get("lever"), 0);
});

test("carries a pedal around the crank's axis without turning it", (): void => {
  const motion = requireArchetypeFixture(MODEL.project(new Map([["crank", 90]]))).motion(2);
  const frame = AutoMovieArchetypeFrame.move(motion, PEDAL.frame);
  // (2, 1, 0) turned 90 degrees about +Y is (0, 1, -2).
  assert.ok(Math.hypot(frame.translation.x, frame.translation.y - 1, frame.translation.z + 2) <= ROUNDING);
  const { x, y, z, w } = frame.rotation;
  assert.ok(Math.hypot(x, y, z, Math.abs(w) - 1) <= ROUNDING);
});

test("turns a contact on a carried part with the articulation that carries the part", (): void => {
  const frame = AutoMovieArchetypeFrame.move(requireArchetypeFixture(MODEL.project(new Map([["crank", 90]]))).motion(3), GRIP.frame);
  assert.ok(Math.hypot(frame.translation.x, frame.translation.y, frame.translation.z + 1) <= ROUNDING);
});

test("refuses a follower driven outside its own range", (): void => {
  // 160 degrees of crank sets the lever to 40, past its 30.
  assertArchetypeRefused(MODEL.project(new Map([["crank", 160]])), {
    domain: "archetype",
    kind: "articulation",
    axis: "lever",
    value: 40,
    feasible: { kind: "range", minimum: 0, maximum: 30, unit: "degrees" },
  });
});

test("refuses a follower whose leader is no articulation of the model", (): void => {
  const model = prepareModelArticulation("rig", {
    parts: [],
    affordances: [GRIP, { ...LEVER, follows: { type: "ratio", id: "grip", ratio: 1 } }],
  });
  assertArchetypeRefused(model.project(new Map()), { kind: "articulation", axis: "lever", value: "grip" });
});

test("indexes rest affordances only at preparation and keeps interleaved projections memoized and isolated", (): void => {
  let affordanceReads: number = 0;
  const rawAffordances: readonly IAutoMovieAffordance[] = [CRANK, LEVER, PEDAL, GRIP];
  const rest: Parameters<typeof prepareModelArticulation>[1] = {
    parts: [],
    get affordances(): IAutoMovieAffordance[] {
      ++affordanceReads;
      return [...rawAffordances];
    },
  };
  const prepared = prepareModelArticulation("rig", rest);
  const preparedReads: number = affordanceReads;
  assert.ok(preparedReads > 0);

  const states: readonly ReadonlyMap<string, number>[] = [
    new Map([["crank", 90]]),
    new Map(),
    new Map([["crank", 45], ["pedal", 0.25]]),
    new Map([["crank", 120]]),
  ];
  const interleaved: readonly ReadonlyMap<string, number>[] = [
    ...states,
    ...states,
    ...[...states].reverse(),
    states[2]!,
    states[0]!,
  ];
  for (const state of interleaved) {
    const projected = requireArchetypeFixture(prepared.project(state));
    // Repeated motion(place) queries in one projection return the memoized frame motion identity.
    for (let place: number = 0; place < rawAffordances.length; ++place)
      assert.equal(projected.motion(place), projected.motion(place));
  }
  // Work-count guard: zero reads of rest.affordances during projection sampling.
  assert.equal(affordanceReads, preparedReads);

  // Bit-exact parity (including signed zero) against a fresh preparation for every state.
  for (const state of states) {
    const cached = requireArchetypeFixture(prepared.project(state));
    const fresh = requireArchetypeFixture(prepareModelArticulation("rig", { parts: [], affordances: [...rawAffordances] }).project(state));
    assert.deepEqual([...cached.travels], [...fresh.travels]);
    for (let place: number = 0; place < rawAffordances.length; ++place) {
      const a = cached.motion(place);
      const b = fresh.motion(place);
      assert.ok(Object.is(a.translation.x, b.translation.x));
      assert.ok(Object.is(a.translation.y, b.translation.y));
      assert.ok(Object.is(a.translation.z, b.translation.z));
      assert.ok(Object.is(a.rotation.x, b.rotation.x));
      assert.ok(Object.is(a.rotation.y, b.rotation.y));
      assert.ok(Object.is(a.rotation.z, b.rotation.z));
      assert.ok(Object.is(a.rotation.w, b.rotation.w));
    }
  }
});
