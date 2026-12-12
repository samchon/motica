import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieRigidTransform } from "@automovie/interface";


import type { AutoMovieMotionRail } from "../../../entity/AutoMovieMotionRail";
import { preparePose } from "./preparePose";
import { tripInstants } from "./tripInstants";
import { tripRange } from "./tripRange";

function trip(from: number, to: number, closed: boolean): AutoMovieMotionRail.ITrip {
  return {
    path: {
      length: 12,
      closed,
      at: () => assert.fail("Trip admission only reads the track limits"),
      nearest: () => assert.fail("Trip admission only reads the track limits"),
    },
    run: {
      from,
      to,
      start: 2,
      rate: 3,
      acceleration: 2,
      jerk: 1,
    },
  };
}

test("admits either trip direction at the exact open track limits", () => {
  assert.equal(tripRange(trip(3, 12, false), 3), null);
  assert.equal(tripRange(trip(12, 3, false), 3), null);
  assert.equal(tripRange(trip(-2, 15, true), 3), null);
});

test("gives the first offending endpoint and the available head range", () => {
  for (const [from, to, axis, value] of [
    [2, 15, "run.from", 2],
    [6, 15, "run.to", 15],
  ] as const) {
    const refusal = tripRange(trip(from, to, false), 3);
    assert.equal(refusal?.cause, "head");
    assert.equal(refusal?.axis, axis);
    assert.equal(refusal?.value, value);
    assert.deepEqual(refusal?.feasible, {
      kind: "range",
      minimum: 3,
      maximum: 12,
      unit: "m",
    });
  }
  assert.deepEqual(tripInstants(2, 7.5), [
    { name: "depart", time: 2 },
    { name: "arrive", time: 7.5 },
  ]);
});

test("retains the prepared mount and applies the current track frame on every read", () => {
  const mount: IAutoMovieRigidTransform = {
    position: { x: 1, y: 2, z: 3 },
    rotation: { x: 1, y: 0, z: 0, w: 0 },
  };
  const read = preparePose(mount);
  mount.position.x = 20;
  const frame: IAutoMovieRigidTransform = {
    position: { x: 4, y: 5, z: 6 },
    rotation: { x: 0, y: 1, z: 0, w: 0 },
  };
  const after = read(frame);
  // Half-turn about Y flips the mount's X and Z. Y then X composes to a Z half-turn.
  assert.deepEqual(after.root.position, { x: 3, y: 7, z: 3 });
  assert.equal(Math.abs(after.root.rotation.z), 1);
  assert.deepEqual(after.links, {});
  assert.deepEqual(after.travels, {});
  assert.deepEqual(read({
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  }).root.position, { x: 1, y: 2, z: 3 });
  assert.deepEqual(read(frame), after);
  assert.deepEqual(preparePose()(frame), { root: frame, links: {}, travels: {} });
});
