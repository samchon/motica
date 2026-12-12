import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieEnginePhysicalProp } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieRigidTransform } from "@automovie/interface";

import { spinDown } from "./spinDown";

describe("spinDown", () => {
  test("binds the settling disc to the entity on the film clock, cueing flat", () => {
    const result = spinDown({ entity: ENTITY, motion: MOTION });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert.ok(result.value !== null);
    const plan: IAutoMovieMotionEntityPlan<"body"> = result.value;
    assert.equal(plan.entity, ENTITY);
    assert.equal(plan.start, 7);
    assert.deepEqual(plan.instants.map(({ name }) => name), ["flat"]);
    assert.equal(plan.instants.at(-1)!.time, plan.end);
    assert.deepEqual(plan.cycles, []);
    const middle: number = (plan.start + plan.end) / 2;
    const root: IAutoMovieRigidTransform = plan.pose(middle).root;
    same(plan.pose(6).root, plan.pose(7).root, "held before the start");
    same(plan.pose(plan.end + 1).root, plan.pose(plan.end).root, "held after the end");
    same(plan.pose(middle).root, root, "replayed");
    same(plan.rate(middle)!.transform, root, "rate frame");
  });

  test("passes the kernel's refusal of an edge-on release through", () => {
    const result = spinDown({ entity: ENTITY, motion: { ...MOTION, tilt: 90 } });
    assert.equal(result.success, false);
    if (!result.success) assert.equal(result.errors[0]!.cause, "tilt");
  });
});

const ENTITY: IAutoMovieEntity<"body"> = {
  id: "coin",
  profile: null,
  rig: {
    id: "coin",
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

/** A 5 cm, 25 g disc released at 6 degrees of tilt at 7 s. */
const MOTION: AutoMovieEnginePhysicalProp.ISpinDown = {
  surface: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, friction: 0.5, resistance: 0.12 },
  point: { x: 0, y: 0, z: 0 },
  radius: 0.05,
  thickness: 0.002,
  mass: 0.025,
  tilt: 6,
  start: 7,
};

/** Assert two frames agree within 1e-9. */
function same(a: IAutoMovieRigidTransform, b: IAutoMovieRigidTransform, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a.position[axis] - b.position[axis]) < 1e-9, `${label}: position ${axis}`);
  const dot: number =
    a.rotation.x * b.rotation.x + a.rotation.y * b.rotation.y + a.rotation.z * b.rotation.z + a.rotation.w * b.rotation.w;
  assert.ok(1 - Math.abs(dot) < 1e-9, `${label}: rotation`);
}
