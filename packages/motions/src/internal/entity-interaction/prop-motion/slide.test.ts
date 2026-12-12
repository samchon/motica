import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieEnginePhysicalProp } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieRigidTransform } from "@automovie/interface";

import { slide } from "./slide";

describe("slide", () => {
  test("binds the sliding object to the entity on the film clock, cueing rest", () => {
    const result = slide({ entity: ENTITY, motion: MOTION });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert.ok(result.value !== null);
    const plan: IAutoMovieMotionEntityPlan<"body"> = result.value;
    assert.equal(plan.entity, ENTITY);
    assert.equal(plan.start, 5);
    assert.deepEqual(plan.instants.map(({ name }) => name), ["rest"]);
    assert.equal(plan.instants.at(-1)!.time, plan.end);
    assert.deepEqual(plan.cycles, []);
    const middle: number = (plan.start + plan.end) / 2;
    const root: IAutoMovieRigidTransform = plan.pose(middle).root;
    same(plan.pose(4).root, plan.pose(5).root, "held before the start");
    same(plan.pose(plan.end + 1).root, plan.pose(plan.end).root, "held after the end");
    same(plan.pose(middle).root, root, "replayed");
    same(plan.rate(middle)!.transform, root, "rate frame");
  });

  test("passes the kernel's refusal of an empty window through", () => {
    const result = slide({ entity: ENTITY, motion: { ...MOTION, end: 5 } });
    assert.equal(result.success, false);
    if (!result.success) assert.equal(result.errors[0]!.cause, "interval");
  });
});

const ENTITY: IAutoMovieEntity<"body"> = {
  id: "crate",
  profile: null,
  rig: {
    id: "crate",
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

/** An object shoved at 3 m/s along +X over 5 to 7 s on a level floor. */
const MOTION: AutoMovieEnginePhysicalProp.ISlide = {
  surface: { point: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, friction: 0.5, resistance: 0.12 },
  from: { position: { x: 0, y: 0.25, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  velocity: { x: 3, y: 0, z: 0 },
  start: 5,
  end: 7,
};

/** Assert two frames agree within 1e-9. */
function same(a: IAutoMovieRigidTransform, b: IAutoMovieRigidTransform, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a.position[axis] - b.position[axis]) < 1e-9, `${label}: position ${axis}`);
  const dot: number =
    a.rotation.x * b.rotation.x + a.rotation.y * b.rotation.y + a.rotation.z * b.rotation.z + a.rotation.w * b.rotation.w;
  assert.ok(1 - Math.abs(dot) < 1e-9, `${label}: rotation`);
}
