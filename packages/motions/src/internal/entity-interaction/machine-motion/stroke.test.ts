import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieMotionProp,
  IAutoMovieVector3,
} from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { stroke } from "./stroke";

describe("stroke", () => {
  test("drives the motor on a jerk-limited profile from rest, holding before the start and at the stop after", () => {
    const { value: plan } = run(stroke({ entity: fixtureEntities.door(), placement: ORIGIN, motor: "leaf", stroke: DRIVE }));
    assert.equal(plan.start, 2);
    for (const [second, degrees] of [
      [1, 0],
      [(2 + plan.end) / 2, 30],
      [plan.end, 60],
      [plan.end + 1, 60],
    ] as const)
      assert.ok(Math.abs(plan.pose(second).travels.leaf! - degrees) < 1e-9, `${second} s`);
  });

  test("writes only the motor and leaves each follower to its rig coupling", () => {
    for (const [entity, stop] of [
      [mounted("engine", CRANK), 360],
      [mounted("wheel", GONDOLA, AXLE), 60],
    ] as const) {
      const { value: plan } = run(stroke({ entity, placement: ORIGIN, motor: "spindle", stroke: { ...DRIVE, to: stop } }));
      for (const second of [1, plan.end + 1]) {
        const { travels } = plan.pose(second);
        assert.deepEqual(Object.keys(travels), ["spindle"], `${entity.id} at ${second} s`);
        assert.ok(Math.abs(travels.spindle! - (second === 1 ? 0 : stop)) < 1e-9, `${entity.id} at ${second} s`);
      }
    }
  });

  test("admits a hinge stroke to its stop and refuses one past it", () => {
    const props = { entity: fixtureEntities.door(), placement: ORIGIN, motor: "leaf" as const };
    assert.equal(stroke({ ...props, stroke: { ...DRIVE, to: 110 } }).success, true);
    const over = stroke({ ...props, stroke: { ...DRIVE, to: 110.01 } });
    assert.equal(over.success, false);
    if (!over.success) assert.equal(over.errors[0]!.axis, "tracks");
  });

  test("refuses a fixed motor", () => {
    const fixed = stroke({ entity: fixtureEntities.door(), placement: ORIGIN, motor: "frame", stroke: DRIVE });
    assert.equal(fixed.success, false);
  });
});

const ORIGIN = fixtureEntities.ORIGIN;
const DRIVE = { start: 2, from: 0, to: 60, rate: 30, acceleration: 20, jerk: 40 };
const AXLE: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
const CRANK: IAutoMovieArticulatedRig.IBone<"frame" | "spindle" | "piston"> = {
  bone: "piston",
  parent: "frame",
  rest: rest(0, 0, 0),
  joint: {
    type: "prismatic",
    axis: { x: 0, y: 0, z: 1 },
    limit: { type: "range", min: -0.45, max: 0 },
    coupling: { type: "crankSlider", leader: "spindle", crank: 0.2, rod: 1 },
  },
};
const GONDOLA: IAutoMovieArticulatedRig.IBone<"frame" | "spindle" | "gondola"> = {
  bone: "gondola",
  parent: "spindle",
  rest: rest(0, 0, 2),
  joint: {
    type: "continuous",
    axis: AXLE,
    coupling: { type: "ratio", leader: "spindle", ratio: -1 },
  },
};

/** The admitted plan. */
function run<Link extends string>(
  result: IAutoMovieMotionProp.IArticulateResult<Link>,
): Extract<IAutoMovieMotionProp.IArticulateResult<Link>, { success: true }> {
  if (!result.success) throw new Error(`${result.errors[0]!.axis}: ${result.errors[0]!.reason}`);
  return result;
}

/** A rest frame with an identity orientation and scale. */
function rest(x: number, y: number, z: number) {
  return { translation: { x, y, z }, rotation: ORIGIN.rotation, scale: { x: 1, y: 1, z: 1 } };
}

/** Mount a follower on the turntable's spindle, made continuous about `axis`. */
function mounted<Follower extends string>(
  id: string,
  follower: IAutoMovieArticulatedRig.IBone<"frame" | "spindle" | Follower>,
  axis: IAutoMovieVector3 = { x: 0, y: 1, z: 0 },
): IAutoMovieEntity<"frame" | "spindle" | Follower> {
  const entity = fixtureEntities.turntable();
  return {
    ...entity,
    id,
    rig: {
      id,
      bones: [
        ...entity.rig.bones.map((bone): IAutoMovieArticulatedRig.IBone<"frame" | "spindle" | Follower> =>
          bone.bone === "spindle" ? { ...bone, joint: { type: "continuous", axis } } : bone,
        ),
        follower,
      ],
    },
  };
}
