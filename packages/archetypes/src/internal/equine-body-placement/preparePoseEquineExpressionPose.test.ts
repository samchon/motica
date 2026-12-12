import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { speciesQuadrupedArchetype } from "../quadruped-anatomy/speciesQuadrupedArchetype";
import { prepareQuadrupedFrames } from "../quadruped-placement/prepareQuadrupedFrames";
import type { IEquineExpressionPoseChannels } from "./IEquineExpressionPoseChannels";
import { prepareEquineExpressionPose } from "./prepareEquineExpressionPose";
import { preparePoseEquineExpressionPose } from "./preparePoseEquineExpressionPose";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("preparePoseEquineExpressionPose", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 83));
  const species = speciesQuadrupedArchetype(horse);
  const framesOf = prepareQuadrupedFrames(horse, QUADRUPED_SKELETON_BONES);
  const rest: readonly (IAutoMovieTransform | undefined)[] = framesOf(horse);
  const prepared = prepareEquineExpressionPose(horse, species, rest);
  const pose = preparePoseEquineExpressionPose(prepared);
  const sample = {
    archetype: horse,
    placement: { translation: { x: 2, y: 0, z: 1 }, rotation: AutoMovieEngineQuaternion.identity(), scale: { x: 1, y: 1, z: 1 } },
  };
  const still: IEquineExpressionPoseChannels = { ears: {}, jaw: 0, lip: 0, roll: 0, tail: { raise: 0, swing: 0 } };
  /** The part ids whose transform changed from the source. */
  function moved(model: typeof horse): string[] {
    return model.parts
      .filter((part: IAutoMovieModelPart, index: number): boolean => {
        const was = horse.parts[index]?.transform;
        if (part.transform === null || was === null || was === undefined) return false;
        return AutoMovieEngineVector3.distance(part.transform.translation, was.translation) > 1e-9 || Math.abs(Math.abs(AutoMovieEngineQuaternion.multiply(part.transform.rotation, AutoMovieEngineQuaternion.inverse(was.rotation)).w) - 1) > 1e-9;
      })
      .map((part: IAutoMovieModelPart): string => part.id);
  }

  test("keeps the sample's placement and, with every channel still, its parts", (): void => {
    const posed = pose(sample, rest, still);
    assert.deepEqual(posed.placement, sample.placement);
    assert.deepEqual(moved(posed.archetype), []);
  });

  test("opens the jaw on the jaw channel about its hinge, moving nothing else", (): void => {
    const posed = pose(sample, rest, { ...still, jaw: 12 });
    assert.deepEqual(moved(posed.archetype), ["jaw"]);
    const hinge = framesOf(posed.archetype)[QUADRUPED_SKELETON_INDEX.jaw];
    assert.ok(hinge !== undefined && AutoMovieEngineVector3.distance(hinge.translation, rest[QUADRUPED_SKELETON_INDEX.jaw]!.translation) <= 1e-9);
  });

  test("turns an ear about its root on its channel, moving nothing else", (): void => {
    const posed = pose(sample, rest, { ...still, ears: { left: { direction: { x: 1, y: 0, z: 1 }, share: 1 } } });
    assert.deepEqual(moved(posed.archetype), ["leftEar"]);
    const root = framesOf(posed.archetype)[QUADRUPED_SKELETON_INDEX.leftEar];
    assert.ok(root !== undefined && AutoMovieEngineVector3.distance(root.translation, rest[QUADRUPED_SKELETON_INDEX.leftEar]!.translation) <= 1e-9);
  });

  test("carries the jaw, the lip and the ears with a turned head, each keeping its frame in the head's", (): void => {
    const identity = AutoMovieEngineQuaternion.identity();
    const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(20);
    const frames = framesOf(pose(sample, rest, { ...still, head: { share: 1, turn: { neck: identity, head: turn } } }).archetype);
    const local = (head: IAutoMovieTransform, frame: IAutoMovieTransform): IAutoMovieTransform => {
      const inverse = AutoMovieEngineQuaternion.inverse(head.rotation);
      return {
        translation: AutoMovieEngineQuaternion.rotateVector(inverse, AutoMovieEngineVector3.subtract(frame.translation, head.translation)),
        rotation: AutoMovieEngineQuaternion.multiply(inverse, frame.rotation),
        scale: frame.scale,
      };
    };
    const head = QUADRUPED_SKELETON_INDEX.head;
    assert.ok(Math.abs(Math.abs(AutoMovieEngineQuaternion.multiply(frames[head]!.rotation, AutoMovieEngineQuaternion.inverse(rest[head]!.rotation)).w) - 1) > 1e-6, "the head turns");
    for (const bone of AutoMovieArchetypeQuadrupedBody.FACE) {
      const was = rest[QUADRUPED_SKELETON_INDEX[bone]];
      const now = frames[QUADRUPED_SKELETON_INDEX[bone]];
      assert.equal(now === undefined, was === undefined, bone);
      if (was === undefined || now === undefined) continue;
      const before = local(rest[head]!, was);
      const after = local(frames[head]!, now);
      assert.ok(AutoMovieEngineVector3.distance(before.translation, after.translation) <= 1e-9, bone);
      assert.ok(Math.abs(Math.abs(AutoMovieEngineQuaternion.multiply(after.rotation, AutoMovieEngineQuaternion.inverse(before.rotation)).w) - 1) <= 1e-9, bone);
    }
  });

  test("raises the tail without moving the trunk, the head or the limbs", (): void => {
    const changed: string[] = moved(pose(sample, rest, { ...still, tail: { raise: 25, swing: 0 } }).archetype);
    assert.ok(changed.includes("tail"));
    for (const id of changed) assert.ok(!["trunk", "neck", "head", "jaw", ...QUADRUPED_SKELETON_BONES.filter((bone): boolean => bone.endsWith("Fore") || bone.endsWith("Hind"))].includes(id), id);
  });
});
