import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineKinematics, AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { prepareOfQuadrupedSkeletonArchetype } from "../quadruped-anatomy/prepareOfQuadrupedSkeletonArchetype";
import { prepareEquineSwimPose } from "./prepareEquineSwimPose";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("prepareEquineSwimPose", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 73));
  const neutral: readonly (IAutoMovieTransform | undefined)[] = AutoMovieEngineKinematics.prepareArticulatedRig(
    prepareOfQuadrupedSkeletonArchetype(horse)(horse),
  )
    .demand()
    .read();
  const pose = prepareEquineSwimPose(neutral);
  const placement: IAutoMovieTransform = {
    translation: { x: 1, y: -0.8, z: 4 },
    rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(40),
    scale: { x: 1, y: 1, z: 1 },
  };
  const phases = { leftFore: 0, rightFore: 0.5, leftHind: 0.25, rightHind: 0.75 };
  /** A rotation's angle, degrees. */
  const degrees = (q: IAutoMovieQuaternion): number => (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI;
  /** The angle between two rotations, degrees. */
  const between = (p: IAutoMovieQuaternion | undefined, q: IAutoMovieQuaternion | undefined): number =>
    p === undefined || q === undefined ? Number.NaN : degrees(AutoMovieEngineQuaternion.multiply(p, AutoMovieEngineQuaternion.inverse(q)));

  test("places the neutral trunk by the placement", (): void => {
    const trunk = neutral[QUADRUPED_SKELETON_INDEX.trunk];
    assert.ok(trunk !== undefined);
    assert.deepEqual(pose(placement, phases, 0).root, AutoMovieArchetypeFrame.compose(placement, trunk));
  });

  test("raises the neck about its root by the authored angle, the head riding it", (): void => {
    const level = pose(placement, phases, 0);
    const raised = pose(placement, phases, 30);
    assert.ok(Math.abs(between(raised.local[QUADRUPED_SKELETON_INDEX.neck], level.local[QUADRUPED_SKELETON_INDEX.neck]) - 30) <= 1e-9);
    assert.ok(between(raised.local[QUADRUPED_SKELETON_INDEX.head], level.local[QUADRUPED_SKELETON_INDEX.head]) <= 1e-9);
  });

  test("repeats each limb's stroke every whole cycle", (): void => {
    const once = pose(placement, phases, 10);
    const again = pose(placement, { leftFore: 1, rightFore: 1.5, leftHind: 1.25, rightHind: 1.75 }, 10);
    for (const [index, rotation] of once.local.entries())
      if (rotation !== undefined) assert.ok(between(again.local[index], rotation) <= 1e-9, `bone ${index}`);
  });

  test("leaves the trunk without a parent rotation", (): void => {
    assert.equal(pose(placement, phases, 0).local[QUADRUPED_SKELETON_INDEX.trunk], undefined);
  });
});
