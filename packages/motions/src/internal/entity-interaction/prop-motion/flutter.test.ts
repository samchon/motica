import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieEnginePhysicalProp } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieRigidTransform } from "@automovie/interface";

import { flutter } from "./flutter";

describe("flutter", () => {
  test("binds the falling sheet to the entity on the film clock, cueing its landing", () => {
    const result = flutter({ entity: ENTITY, motion: MOTION });
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert.ok(result.value !== null);
    const plan: IAutoMovieMotionEntityPlan<"body"> = result.value;
    assert.equal(plan.entity, ENTITY);
    assert.equal(plan.start, 9);
    assert.deepEqual(plan.instants.map(({ name }) => name), ["landing"]);
    assert.equal(plan.instants.at(-1)!.time, plan.end);
    assert.deepEqual(plan.cycles, []);
    const middle: number = (plan.start + plan.end) / 2;
    const root: IAutoMovieRigidTransform = plan.pose(middle).root;
    same(plan.pose(8).root, plan.pose(9).root, "held before the start");
    same(plan.pose(plan.end + 1).root, plan.pose(plan.end).root, "held after the end");
    same(plan.pose(middle).root, root, "replayed");
    same(plan.rate(middle)!.transform, root, "rate frame");
  });

  test("passes the kernel's refusal of a drop through the floor through", () => {
    const result = flutter({ entity: ENTITY, motion: { ...MOTION, ground: 1.5 } });
    assert.equal(result.success, false);
    if (!result.success) assert.equal(result.errors[0]!.cause, "ground");
  });
});

const ENTITY: IAutoMovieEntity<"body"> = {
  id: "sheet",
  profile: null,
  rig: {
    id: "sheet",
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

/** A 20 cm card dropped from rest 1.5 m up at 9 s in still air. */
const MOTION: AutoMovieEnginePhysicalProp.IFlutter = {
  from: { position: { x: 0, y: 1.5, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  velocity: { x: 0, y: 0, z: 0 },
  chord: 0.2,
  thickness: 0.002,
  density: 350,
  spin: 0,
  ground: 0,
  start: 9,
};

/** Assert two frames agree within 1e-9. */
function same(a: IAutoMovieRigidTransform, b: IAutoMovieRigidTransform, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a.position[axis] - b.position[axis]) < 1e-9, `${label}: position ${axis}`);
  const dot: number =
    a.rotation.x * b.rotation.x + a.rotation.y * b.rotation.y + a.rotation.z * b.rotation.z + a.rotation.w * b.rotation.w;
  assert.ok(1 - Math.abs(dot) < 1e-9, `${label}: rotation`);
}
