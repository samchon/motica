import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { fracture } from "./fracture";
import { fractureSeparate } from "./fractureSeparate";

describe("fractureSeparate", () => {
  test("starts each piece at the cue in site order and keeps the closing second", () => {
    const split = fractured(QUARTER);
    const plan = admitted(fractureSeparate(separation(split)));
    assert.deepEqual(plan.instant, { name: "fracture", time: 4.25 });
    assert.equal(plan.end, END);
    assert.equal(plan.at(4.25 - 1e-9), null);
    const pieces = plan.at(4.25)!;
    assert.equal(pieces.length, 2);
    pieces.forEach(({ shard }, index) => assert.equal(shard, split.at(4.25)!.shards[index]));
  });

  test("moves each piece on its own horizontal rate while all fall together, then holds at the floor", () => {
    const plan = admitted(fractureSeparate(separation(fractured(QUARTER))));
    for (const { time, origins, y, vy } of [
      { time: 8, origins: [[5.5625, -4.1875], [5.375, -3.9375]], y: FLOOR, vy: 0 },
      { time: 4.5, origins: [[5.53125, -4.09375], [5.4375, -3.96875]], y: 2 - G / 32, vy: -G / 4 },
      { time: 4.25, origins: [[5.5, -4], [5.5, -4]], y: 2, vy: 0 },
      { time: END, origins: [[5.5625, -4.1875], [5.375, -3.9375]], y: FLOOR, vy: -G / 2 },
    ]) {
      const pieces = plan.at(time)!;
      assert.equal(pieces.length, 2);
      for (const [index, piece] of pieces.entries()) {
        const [x, z] = origins[index]!;
        const rate = VELOCITIES[index]!;
        near(piece.frame.position, { x: x!, y, z: z! }, `piece ${index} at ${time}`);
        near(
          piece.velocity,
          { x: time > END ? 0 : rate.x, y: vy, z: time > END ? 0 : rate.z },
          `piece ${index} velocity at ${time}`,
        );
        const r = piece.frame.rotation;
        assert.ok(1 - Math.abs(r.x * QUARTER.x + r.y * QUARTER.y + r.z * QUARTER.z + r.w * QUARTER.w) < 1e-12);
      }
    }
  });

  test("refuses one rate for two sites, a floor reached early and a piece starting through it", () => {
    const split = fractured(QUARTER);
    const short = fractureSeparate({ ...separation(split), velocities: VELOCITIES.slice(0, 1) });
    assert.equal(short.success, false);
    if (!short.success) {
      assert.equal(short.errors[0]!.cause, "velocity-count");
      assert.equal(short.errors[0]!.axis, "velocities.length");
      assert.equal(short.errors[0]!.value, 1);
      assert.ok(short.value !== null);
      assert.equal(short.value.end, split.instant.time);
      assert.deepEqual(
        [short.errors[0]!.feasible?.kind === "range" ? short.errors[0]!.feasible.minimum : undefined, short.errors[0]!.feasible?.kind === "range" ? short.errors[0]!.feasible.maximum : undefined],
        [2, 2],
      );
    }
    const tilted = fractured({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 });
    for (const [label, change, time] of [
      ["the floor reached before the end", { end: 4.76 }, END],
      ["a rotated piece starting through the floor", { source: tilted, floor: 2.05 }, 4.25],
    ] as const) {
      const refused = fractureSeparate({ ...separation(split), ...change });
      assert.equal(refused.success, false, label);
      if (refused.success) continue;
      assert.equal(refused.errors[0]!.cause, "floor", label);
      assert.equal(refused.errors[0]!.axis, "floor", label);
      const observed = refused.errors[0]!.value;
      assert.ok(typeof observed === "number" && Math.abs(observed - time) < 1e-9, label);
      assert.ok(refused.value !== null && Math.abs(refused.value.end - time) < 1e-9, label);
    }
  });
});

type Link = "body";

const G: number = 9.80665;
const END: number = 4.75;
const FLOOR: number = 2 - G / 8;
const QUARTER: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
const VELOCITIES: AutoMovieMotionProp.IFractureSeparation["velocities"] = [
  { x: 1 / 8, z: -3 / 8 },
  { x: -1 / 4, z: 1 / 8 },
];

const ENTITY: IAutoMovieEntity<Link> = {
  id: "block",
  profile: null,
  rig: {
    id: "block",
    bones: [
      {
        bone: "body",
        parent: null,
        joint: { type: "fixed" },
        rest: { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } },
      },
    ],
  },
  bodies: [],
  sites: [],
  slots: [],
  effectors: [],
};

/** The split falling to the floor by 4.75 s, each piece on its own rate. */
function separation(source: AutoMovieMotionProp.IFracturePlan): AutoMovieMotionProp.IFractureSeparation {
  return { source, end: END, floor: FLOOR, velocities: VELOCITIES };
}

/** A unit cube sliding along +X at 2 m/s from (3, 2, -4), split in two at 4.25 s. */
function fractured(rotation: IAutoMovieQuaternion): AutoMovieMotionProp.IFracturePlan {
  const corners: IAutoMovieVector3[] = [];
  for (let i: number = 0; i < 8; ++i) corners.push({ x: i & 1, y: (i >> 1) & 1, z: (i >> 2) & 1 });
  const source = {
    entity: ENTITY,
    start: 3,
    end: 5,
    cycles: [],
    instants: [],
    pose: (t: number): IAutoMovieMotionPose<Link> => ({
      root: { position: { x: 3 + 2 * (t - 3), y: 2, z: -4 }, rotation },
      links: {},
      travels: {},
    }),
    rate: (): null => null,
  } satisfies IAutoMovieMotionEntityPlan<Link>;
  const split = fracture({
    source: source as AutoMovieMotionProp.IFracture<Link>["source"],
    time: 4.25,
    geometry: { corners, sites: [{ x: 5 / 8, y: 1 / 2, z: 1 / 2 }, { x: 1 / 8, y: 1 / 2, z: 1 / 2 }] },
  });
  if (!split.success) throw new Error(split.errors[0]!.fix);
  assert.ok(split.value !== null);
  return split.value;
}

/** The plan of an admitted separation. */
function admitted(result: ReturnType<typeof fractureSeparate>): AutoMovieMotionProp.IFractureSeparationPlan {
  if (!result.success) throw new Error(result.errors[0]!.fix);
  assert.ok(result.value !== null);
  return result.value;
}

/** Assert two vectors agree within 1e-9 on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a[axis] - b[axis]) < 1e-9, `${label}: ${axis} ${a[axis]} vs ${b[axis]}`);
}
