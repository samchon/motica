import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { rigidQuadrupedRigDelta } from "./rigidQuadrupedRigDelta";

/*
 * Internal shared rigid-frame admission and carrier delta arithmetic.
 */
/**
 * Compute one admitted carrier delta per bone.
 * @param neutral Neutral world frames of the source rig, each at its bone's
 * place in QUADRUPED_SKELETON_BONES; a bone the source does not lay is
 * undefined.
 * @param current Current world frames of that same rig, placed alike.
 * @returns Fresh rigid maps from original coordinates to current coordinates,
 * placed alike; undefined for a bone the source does not lay.
 * @throws {RangeError} For a vocabulary of another length, a bone framed in
 * one state but not the other, invalid rigid frames or unrepresentable
 * derived translations.
 */
export function betweenQuadrupedRigDelta(
  neutral: readonly (IAutoMovieTransform | undefined)[],
  current: readonly (IAutoMovieTransform | undefined)[],
): readonly (AutoMovieArchetypeFrame.IMotion | undefined)[] {
  if (
    neutral.length !== QUADRUPED_SKELETON_BONES.length ||
    current.length !== QUADRUPED_SKELETON_BONES.length ||
    QUADRUPED_SKELETON_BONES.some(
      (_bone: AutoMovieArchetypeQuadrupedBody.Bone, index: number): boolean =>
        (neutral[index] === undefined) !== (current[index] === undefined),
    )
  )
    throw new RangeError(
      "Quadruped deltas require both complete actual FK states",
    );
  const deltas: (AutoMovieArchetypeFrame.IMotion | undefined)[] = [];
  for (let index: number = 0; index < QUADRUPED_SKELETON_BONES.length; index++) {
    const bone: AutoMovieArchetypeQuadrupedBody.Bone = QUADRUPED_SKELETON_BONES[index]!;
    const old: IAutoMovieTransform | undefined = neutral[index];
    const now: IAutoMovieTransform | undefined = current[index];
    if (old === undefined || now === undefined) {
      deltas.push(undefined);
      continue;
    }
    rigidQuadrupedRigDelta(old, bone);
    rigidQuadrupedRigDelta(now, bone);
    const rotation: IAutoMovieTransform["rotation"] =
      AutoMovieEngineQuaternion.multiply(
        now.rotation,
        AutoMovieEngineQuaternion.inverse(old.rotation),
      );
    const translation: IAutoMovieTransform["translation"] =
      AutoMovieEngineVector3.subtract(
        now.translation,
        AutoMovieEngineQuaternion.rotateVector(rotation, old.translation),
      );
    deltas.push({ rotation, translation });
  }
  return deltas;
}
