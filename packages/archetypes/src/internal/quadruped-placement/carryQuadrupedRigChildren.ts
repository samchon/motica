import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { QUADRUPED_SKELETON_BONES } from "../quadruped-anatomy/QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "../quadruped-anatomy/QUADRUPED_SKELETON_INDEX";
import { QUADRUPED_SKELETON_PARENTS } from "../quadruped-anatomy/QUADRUPED_SKELETON_PARENTS";

/**
 * Carry each bone a pose left in place with its parent, parents first, so it
 * keeps its frame in its parent's: a pose that turns the head carries the
 * jaw, the lip and the ears along.
 * @param neutral The frames before the pose, each at its bone's place in
 * QUADRUPED_SKELETON_BONES; a bone the animal does not lay is undefined.
 * @param posed The posed frames, placed alike; a bone the pose left in place
 * holds its neutral frame itself.
 * @returns Fresh frames, placed alike: the posed ones, and each bone left in
 * place under a moved parent moved by its parent's motion.
 */
export function carryQuadrupedRigChildren(
  neutral: readonly (IAutoMovieTransform | undefined)[],
  posed: readonly (IAutoMovieTransform | undefined)[],
): (IAutoMovieTransform | undefined)[] {
  const result: (IAutoMovieTransform | undefined)[] = [...posed];
  QUADRUPED_SKELETON_BONES.forEach(
    (bone: AutoMovieArchetypeQuadrupedBody.Bone, place: number): void => {
      const parent: AutoMovieArchetypeQuadrupedBody.Bone | null =
        QUADRUPED_SKELETON_PARENTS[bone];
      const frame: IAutoMovieTransform | undefined = neutral[place];
      if (parent === null || frame === undefined || posed[place] !== frame)
        return;
      const at: number = QUADRUPED_SKELETON_INDEX[parent];
      const before: IAutoMovieTransform = neutral[at]!;
      const after: IAutoMovieTransform = result[at]!;
      if (after === before) return;
      const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        after.rotation,
        AutoMovieEngineQuaternion.inverse(before.rotation),
      );
      result[place] = AutoMovieArchetypeFrame.move(
        {
          rotation,
          translation: AutoMovieEngineVector3.subtract(
            after.translation,
            AutoMovieEngineQuaternion.rotateVector(rotation, before.translation),
          ),
        },
        frame,
      );
    },
  );
  return result;
}
