import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { fracture } from "./fracture";
import { fractureSettle } from "./fractureSettle";

describe("fractureSettle", () => {
  test("lands each piece from rest when its lowest rotated vertex meets the floor, in site order", () => {
    const plan = admitted(fractureSettle({ source: fractured(TILTED), end: 5, floor: 1 }));
    assert.deepEqual(plan.instant, { name: "fracture", time: START });
    assert.equal(plan.end, 5);
    assert.equal(plan.at(START - 1e-9), null);
    assert.equal(plan.contacts.length, 2);
    plan.contacts.forEach(({ name, time }, i) => {
      assert.equal(name, "floor-contact");
      assert.ok(Math.abs(time - landing(i)) < 1e-9, `piece ${i}`);
    });
  });

  test("falls each piece until its own contact and holds it touching the floor after, in any read order", () => {
    const split = fractured(TILTED);
    const plan = admitted(fractureSettle({ source: split, end: 5, floor: 1 }));
    const [late, early] = [plan.contacts[0]!.time, plan.contacts[1]!.time];
    for (const t of [8, (early + late) / 2, START, late, early - 1e-7, early, late - 1e-7, 5]) {
      const pieces = plan.at(t)!;
      assert.equal(pieces.length, 2);
      for (const [i, piece] of pieces.entries()) {
        const grounded: boolean = t >= plan.contacts[i]!.time;
        const elapsed: number = t - START;
        near(piece.frame.position, { x: 5.5, y: grounded ? 1 - OFFSETS[i]! : 2 - (G * elapsed ** 2) / 2, z: -4 }, `piece ${i} at ${t}`);
        near(piece.velocity, { x: 0, y: grounded ? 0 : -G * elapsed, z: 0 }, `piece ${i} velocity at ${t}`);
        assert.equal(piece.shard, split.at(START)!.shards[i]);
        const lowest: number = lowestY(piece.shard.mesh.positions, AutoMovieEngineRigidTransform.preparePoint(piece.frame));
        if (grounded) assert.ok(Math.abs(lowest - 1) < 1e-9, `piece ${i} touches at ${t}`);
        else assert.ok(lowest > 1, `piece ${i} clears at ${t}`);
      }
    }
  });

  test("holds a piece whose contact falls exactly at release or at the closing second", () => {
    const upright = fractured(QUARTER);
    for (const [floor, time] of [
      [2, START],
      [2 - G / 8, 4.75],
    ] as const) {
      const plan = admitted(fractureSettle({ source: upright, floor, end: 4.75 }));
      assert.deepEqual(plan.contacts.map(({ time }) => time), [time, time]);
      for (const piece of plan.at(time)!) {
        assert.ok(Math.abs(piece.frame.position.y - floor) < 1e-9);
        near(piece.velocity, { x: 0, y: 0, z: 0 }, `held at ${time}`);
      }
    }
  });

  test("refuses a span ending before a piece lands and a piece starting through the floor", () => {
    const source = fractured(TILTED);
    const short: number = (landing(0) + landing(1)) / 2;
    for (const [label, change, axis, value] of [
      ["the upper piece misses the span", { end: short }, "end", short],
      ["the lower piece starts through the floor", { floor: 2.1 }, "floor", START],
    ] as const) {
      const refused = fractureSettle({ source, end: 5, floor: 1, ...change });
      assert.equal(refused.success, false, label);
      if (refused.success) continue;
      assert.equal(refused.errors[0]!.cause, "floor", label);
      assert.equal(refused.errors[0]!.axis, axis, label);
      assert.equal(refused.value, value, label);
    }
  });
});

type Link = "body";

const G: number = 9.80665;
const START: number = 4.25;
const QUARTER: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };
/** A quarter turn about +Z, which lowers the 5/8 piece's corner below the source origin. */
const TILTED: IAutoMovieQuaternion = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
/** How far each tilted piece's lowest vertex sits below the origin. */
const OFFSETS: readonly number[] = [3 / 8, 0];

/** The second a tilted piece's lowest vertex reaches a floor 1 m up, from rest at 2 m. */
function landing(i: number): number {
  return START + Math.sqrt((2 * (2 + OFFSETS[i]! - 1)) / G);
}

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
    time: START,
    geometry: { corners, sites: [{ x: 5 / 8, y: 1 / 2, z: 1 / 2 }, { x: 1 / 8, y: 1 / 2, z: 1 / 2 }] },
  });
  if (!split.success) throw new Error(split.errors[0]!.fix);
  assert.ok(split.value !== null);
  return split.value;
}

/** The plan of an admitted settle. */
function admitted(result: ReturnType<typeof fractureSettle>): AutoMovieMotionProp.IFractureSettlePlan {
  if (!result.success) throw new Error(result.errors[0]!.fix);
  assert.ok(result.value !== null);
  return result.value;
}

/** The lowest world height of placed packed vertices. */
function lowestY(vertices: readonly number[], place: (p: IAutoMovieVector3) => IAutoMovieVector3): number {
  let lowest: number = Infinity;
  for (let i: number = 0; i < vertices.length; i += 3)
    lowest = Math.min(lowest, place({ x: vertices[i]!, y: vertices[i + 1]!, z: vertices[i + 2]! }).y);
  return lowest;
}

/** Assert two vectors agree within 1e-9 on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a[axis] - b[axis]) < 1e-9, `${label}: ${axis} ${a[axis]} vs ${b[axis]}`);
}
