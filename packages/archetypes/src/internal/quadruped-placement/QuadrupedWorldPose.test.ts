import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieTransform, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import type { IQuadrupedWorldPosePose } from "./IQuadrupedWorldPosePose";
import { QuadrupedRecord } from "./QuadrupedRecord";
import { QuadrupedWorldPose } from "./QuadrupedWorldPose";
import { ofQuadrupedCarriage } from "./ofQuadrupedCarriage";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// 2 m along +X and 1 m back, turned a quarter turn about +Y.
const PLACEMENT: IAutoMovieTransform = {
  translation: { x: 2, y: 0, z: -1 },
  rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
  scale: { x: 1, y: 1, z: 1 },
};

function translation(transform: IAutoMovieTransform | null): IAutoMovieVector3 {
  assert.ok(transform !== null, "a placed part");
  return transform.translation;
}

function same(a: IAutoMovieQuaternion | undefined, b: IAutoMovieQuaternion | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return Math.abs(Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w) - 1) < 1e-9;
}

describe("QuadrupedWorldPose", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));
  const world = QuadrupedWorldPose(horse, ofQuadrupedCarriage(horse, QuadrupedRecord(horse).species));

  test("reads the trunk as the root, with no parent-local rotation of its own", (): void => {
    const pose: IQuadrupedWorldPosePose = world.read(horse, PLACEMENT);
    assert.equal(pose.local[QUADRUPED_SKELETON_INDEX.trunk], undefined);
    assert.ok(pose.local[QUADRUPED_SKELETON_INDEX.leftForePastern] !== undefined);
    const level: IQuadrupedWorldPosePose = world.read(horse, {
      ...PLACEMENT,
      translation: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    });
    // The placement moves the root rigidly: a quarter turn about +Y sends (x, z) to (z, -x).
    assert.ok(
      vclose(
        pose.root.translation,
        { x: 2 + level.root.translation.z, y: level.root.translation.y, z: -1 - level.root.translation.x },
        1e-9,
      ),
    );
  });

  test("lays a read pose back onto the source animal where it stood", (): void => {
    const emitted = world.emit(world.read(horse, PLACEMENT), PLACEMENT);
    horse.parts.forEach((part, k): void => {
      const back = emitted.parts[k];
      assert.ok(back !== undefined && back.id === part.id);
      assert.ok(vclose(translation(back.transform), translation(part.transform), 1e-9), part.id);
    });
    horse.affordances.forEach((contact, k): void => {
      const back = emitted.affordances[k];
      assert.ok(back !== undefined && vclose(back.frame.translation, contact.frame.translation, 1e-9), contact.id);
    });
  });

  test("reads back an emitted pose with a bent joint", (): void => {
    const pose: IQuadrupedWorldPosePose = world.read(horse, PLACEMENT);
    const knee: number = QUADRUPED_SKELETON_INDEX.leftHindTibia;
    const local = [...pose.local];
    const bent: IAutoMovieQuaternion | undefined = local[knee];
    assert.ok(bent !== undefined);
    local[knee] = AutoMovieEngineQuaternion.multiply(bent, AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(30));
    const turned: IQuadrupedWorldPosePose = { root: pose.root, local };
    const read: IQuadrupedWorldPosePose = world.read(world.emit(turned, PLACEMENT), PLACEMENT);
    assert.ok(vclose(read.root.translation, turned.root.translation, 1e-9));
    turned.local.forEach((rotation, k): void => assert.ok(same(read.local[k], rotation), String(k)));
  });

  test("starts a cut at the outgoing pose and ends it at the incoming one", (): void => {
    const source: IQuadrupedWorldPosePose = world.read(horse, PLACEMENT);
    const moved: IAutoMovieTransform = { ...PLACEMENT, translation: { x: 3, y: 0, z: -1 } };
    const target: IQuadrupedWorldPosePose = world.read(horse, moved);
    const blend = world.capture(source, source, target, target, 1 / 24, 0.5);
    assert.ok(vclose(blend(0, target).root.translation, source.root.translation, 1e-9));
    assert.ok(vclose(blend(0.5, target).root.translation, target.root.translation, 1e-9));
  });
});
