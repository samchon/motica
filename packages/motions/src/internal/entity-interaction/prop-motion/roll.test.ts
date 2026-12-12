import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieEnginePhysicalProp } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieRigidTransform } from "@automovie/interface";

import { roll } from "./roll";

describe("roll", () => {
  test("binds the rolling ball to the entity on the film clock, cueing rolling then rest", () => {
    const result = roll({ entity: ENTITY, motion: MOTION });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert.ok(result.value !== null);
    const plan: IAutoMovieMotionEntityPlan<"body"> = result.value;
    assert.equal(plan.entity, ENTITY);
    assert.equal(plan.start, 4);
    assert.deepEqual(plan.instants.map(({ name }) => name), ["rolling", "rest"]);
    assert.equal(plan.instants.at(-1)!.time, plan.end);
    assert.deepEqual(plan.cycles, []);
    const middle: number = (plan.start + plan.end) / 2;
    const root: IAutoMovieRigidTransform = plan.pose(middle).root;
    same(plan.pose(3).root, plan.pose(4).root, "held before the start");
    same(plan.pose(plan.end + 1).root, plan.pose(plan.end).root, "held after the end");
    same(plan.pose(middle).root, root, "replayed");
    same(plan.rate(middle)!.transform, root, "rate frame");
  });

  test("passes the kernel's refusal of a centre off the surface through", () => {
    const result = roll({ entity: ENTITY, motion: { ...MOTION, from: { ...MOTION.from, position: { x: 0, y: 0.252, z: 0 } } } });
    assert.equal(result.success, false);
    const error: (typeof result.errors)[number] = result.errors[0]!;
    assert.ok("cause" in error);
    assert.equal(error.cause, "apart");
  });
});

const ENTITY: IAutoMovieEntity<"body"> = {
  id: "ball",
  profile: null,
  rig: {
    id: "ball",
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

/** A 0.25 m ball rolled at 2.4 m/s along +X from 4 s on a level floor. */
const MOTION: AutoMovieEnginePhysicalProp.IRoll = {
  surface: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, friction: 0.5, resistance: 0.12 },
  from: { position: { x: 0, y: 0.25, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  velocity: { x: 2.4, y: 0, z: 0 },
  spin: { x: 0, y: 0, z: 0 },
  radius: 0.25,
  gyration: 0.4,
  start: 4,
  end: 12,
};

/** Assert two frames agree within 1e-9. */
function same(a: IAutoMovieRigidTransform, b: IAutoMovieRigidTransform, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a.position[axis] - b.position[axis]) < 1e-9, `${label}: position ${axis}`);
  const dot: number =
    a.rotation.x * b.rotation.x + a.rotation.y * b.rotation.y + a.rotation.z * b.rotation.z + a.rotation.w * b.rotation.w;
  assert.ok(1 - Math.abs(dot) < 1e-9, `${label}: rotation`);
}
