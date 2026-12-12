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
import { fractureFall } from "./fractureFall";

describe("fractureFall", () => {
  test("drops the shards from rest at the cue pose, touching the floor at the closing second", () => {
    const split = fractured(QUARTER);
    const fall = admitted(fractureFall({ source: split, end: END, floor: FLOOR }));
    assert.deepEqual(fall.instant, { name: "fracture", time: 4.25 });
    assert.equal(fall.at(4.249), null);
    const shards = split.at(4.25)!.shards;
    for (const [t, y, vy] of [
      [8, FLOOR, 0],
      [4.5, 2 - G / 32, -G / 4],
      [4.25, 2, 0],
      [END, FLOOR, -G / 2],
    ] as const) {
      const placed = fall.at(t)!;
      assert.equal(placed.shards, shards, `t=${t}`);
      near(placed.frame.position, { x: 5.5, y, z: -4 }, `position at ${t}`);
      near(placed.velocity, { x: 0, y: vy, z: 0 }, `velocity at ${t}`);
      const { rotation } = placed.frame;
      assert.ok(1 - Math.abs(rotation.x * QUARTER.x + rotation.y * QUARTER.y + rotation.z * QUARTER.z + rotation.w * QUARTER.w) < 1e-12);
    }
  });

  test("refuses a floor met early or crossed at the cue, a corner turned through it and an empty span", () => {
    const split = fractured(QUARTER);
    const tilted = fractured({ x: 0, y: 0, z: -Math.SQRT1_2, w: Math.SQRT1_2 });
    for (const [label, source, end, floor, type, axis] of [
      ["floor before the closing second", split, END + 0.01, FLOOR, "floor", "floor"],
      ["floor through the shards at the cue", split, END, 3, "floor", "floor"],
      ["a rotated corner reaches the floor", tilted, END, 0, "floor", "floor"],
      ["no flight span", split, 4.25, FLOOR, "span", "end"],
    ] as const) {
      const refused = fractureFall({ source, end, floor });
      assert.equal(refused.success, false, label);
      if (refused.success) continue;
      assert.equal(refused.errors[0]!.cause, type, label);
      assert.equal(refused.errors[0]!.axis, axis, label);
      if (label === "floor before the closing second") {
        assert.ok(refused.value);
        near(refused.value.at(4.5)!.frame.position, { x: 5.5, y: 2 - G / 32, z: -4 }, "available descent");
        near(refused.value.at(8)!.frame.position, { x: 5.5, y: FLOOR, z: -4 }, "held at first floor contact");
        near(refused.errors[0]!.location!.point!, { x: 5.5, y: FLOOR, z: -4 }, "world floor witness");
      }
    }
  });
});

type Link = "body";

const G: number = 9.80665;
const END: number = 4.75;
/** The floor the unturned cube's base reaches after half a second of fall. */
const FLOOR: number = 2 - G / 8;
const QUARTER: IAutoMovieQuaternion = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 };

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
    time: 4.25,
    geometry: { corners, sites: [{ x: 5 / 8, y: 1 / 2, z: 1 / 2 }, { x: 1 / 8, y: 1 / 2, z: 1 / 2 }] },
  });
  if (!split.success) throw new Error(split.errors[0]!.fix);
  assert.ok(split.value !== null);
  return split.value;
}

/** The plan of an admitted fall. */
function admitted(result: ReturnType<typeof fractureFall>): AutoMovieMotionProp.IFractureFallPlan {
  if (!result.success) throw new Error(result.errors[0]!.fix);
  assert.ok(result.value !== null);
  return result.value;
}

/** Assert two vectors agree within 1e-9 on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a[axis] - b[axis]) < 1e-9, `${label}: ${axis} ${a[axis]} vs ${b[axis]}`);
}
