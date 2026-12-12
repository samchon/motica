import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieEntity, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import { flutter } from "./flutter";
import { flutterInWind } from "./flutterInWind";

describe("flutterInWind", () => {
  test("lands where the fall lands under the same steady wind, in still air and a crosswind", () => {
    for (const x of [0, 0.5]) {
      const mean: IAutoMovieVector3 = { x, y: 0, z: 0 };
      const result = flutterInWind({ entity: ENTITY, motion: MOTION, wind: { mean } });
      const reference = flutter({ entity: ENTITY, motion: { ...MOTION, wind: (): IAutoMovieVector3 => ({ ...mean }) } });
      if (!result.success) throw new Error(result.errors[0]!.fix);
      if (!reference.success) throw new Error(reference.errors[0]!.fix);
      assert.ok(result.value !== null && reference.value !== null);
      const plan = result.value;
      assert.equal(plan.entity, ENTITY);
      assert.equal(plan.start, 9);
      assert.equal(plan.end, reference.value.end, `wind ${x}`);
      assert.deepEqual(plan.instants, [{ name: "landing", time: plan.end }]);
      const landed: IAutoMovieRigidTransform = plan.pose(plan.end).root;
      plan.pose(plan.start);
      same(landed, reference.value.pose(plan.end).root, `wind ${x}`);
      same(plan.pose(plan.end).root, landed, `replay in wind ${x}`);
    }
  });

  test("passes a wind refusal and a fall refusal through", () => {
    const mean: IAutoMovieVector3 = { x: 0.5, y: 0, z: 0 };
    const gusty = flutterInWind({
      entity: ENTITY,
      motion: MOTION,
      wind: { mean, gusts: { intensity: 0.12, length: 0, seed: "garden" } },
    });
    assert.equal(gusty.success, false);
    if (!gusty.success) {
      assert.equal(gusty.errors[0]!.cause, "gusts");
      assert.equal(gusty.errors[0]!.axis, "gusts.length");
    }
    const grounded = flutterInWind({ entity: ENTITY, motion: { ...MOTION, ground: MOTION.from.position.y }, wind: { mean } });
    assert.equal(grounded.success, false);
    if (!grounded.success) {
      assert.equal(grounded.errors[0]?.cause, "ground");
      assert.equal(grounded.errors[0]?.axis, "ground");
    }
  });
});

const ENTITY: IAutoMovieEntity<"body"> = {
  id: "leaf",
  profile: null,
  rig: {
    id: "leaf",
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

/** A 20 cm card dropped from rest 1.5 m up at 9 s. */
const MOTION: AutoMovieMotionProp.IWindFlutter<"body">["motion"] = {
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
