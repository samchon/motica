import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieTransform,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { prepareQuadrupedFrames } from "../quadruped-placement/prepareQuadrupedFrames";
import { QUADRUPED_EQUID_ARCHETYPES } from "./QUADRUPED_EQUID_ARCHETYPES";
import { QUADRUPED_SCAPULA_BONES } from "./QUADRUPED_SCAPULA_BONES";
import { QUADRUPED_SKELETON_BONES } from "./QUADRUPED_SKELETON_BONES";
import { QUADRUPED_SKELETON_INDEX } from "./QUADRUPED_SKELETON_INDEX";
import { QUADRUPED_SKELETON_PARENTS } from "./QUADRUPED_SKELETON_PARENTS";
import { prepareQuadrupedJointLimit } from "./prepareQuadrupedJointLimit";

/**
 * Read the built links into the shared generic rig representation: every bar
 * of the body, and each of the jaw, the lip and the ears the animal lays, hung
 * from its parent at its rest, with a spherical joint on the bar's anatomical
 * axes bounded by its measured range (`prepareQuadrupedJointLimit`).
 * @param source The model whose parts every read keeps in order.
 * @returns The reader of an animal's rig.
 */
export function prepareOfQuadrupedSkeletonArchetype(
  source: Pick<AutoMovieArchetype, "parts">,
): (
  animal: Pick<AutoMovieArchetype, "id" | "archetype" | "record" | "parts">,
) => IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone> {
  const framesOf: ReturnType<typeof prepareQuadrupedFrames> =
    prepareQuadrupedFrames(source, QUADRUPED_SKELETON_BONES);
  const axes: IAutoMovieTransform = AutoMovieArchetypeFrame.upright({
    x: 0,
    y: 0,
    z: 0,
  });
  const bones: readonly AutoMovieArchetypeQuadrupedBody.Bone[] = [
    "trunk",
    "hindquarters",
    "neck",
    "head",
    ...AutoMovieArchetypeQuadrupedBody.FACE,
    ...AutoMovieArchetypeQuadrupedBody.TAIL,
    ...Object.values(QUADRUPED_SCAPULA_BONES),
    ...AutoMovieArchetypeQuadrupedBody.LIMBS.flatMap(
      (limb: AutoMovieArchetypeQuadrupedBody.Limb): AutoMovieArchetypeQuadrupedBody.Bone[] =>
        [...AutoMovieArchetypeQuadrupedBody.BONES[limb]],
    ),
  ];
  return (animal): IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone> => {
    const frames: readonly (IAutoMovieTransform | undefined)[] = framesOf(animal);
    const equid: boolean = QUADRUPED_EQUID_ARCHETYPES.includes(animal.archetype);
    const inverses: readonly (IAutoMovieTransform["rotation"] | undefined)[] = frames.map(
      (frame: IAutoMovieTransform | undefined): IAutoMovieTransform["rotation"] | undefined =>
        frame === undefined ? undefined : AutoMovieEngineQuaternion.inverse(frame.rotation),
    );
    return {
      id: `${animal.id}/quadruped`,
      // A face bone joins the rig only where the animal lays its part.
      bones: bones.flatMap(
        (bone: AutoMovieArchetypeQuadrupedBody.Bone): IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone>["bones"][number][] => {
          const parent: AutoMovieArchetypeQuadrupedBody.Bone | null = QUADRUPED_SKELETON_PARENTS[bone];
          const frame: IAutoMovieTransform | undefined = frames[QUADRUPED_SKELETON_INDEX[bone]];
          if (frame === undefined) return [];
          const base: IAutoMovieTransform = parent === null ? axes : frames[QUADRUPED_SKELETON_INDEX[parent]]!;
          const inverse: IAutoMovieTransform["rotation"] = parent === null ? axes.rotation : inverses[QUADRUPED_SKELETON_INDEX[parent]]!;
          const joint: ReturnType<typeof prepareQuadrupedJointLimit> = prepareQuadrupedJointLimit(
            bone,
            frame,
            parent === null ? null : base,
            equid,
          );
          return [
            {
              bone,
              parent,
              rest: {
                translation: AutoMovieEngineQuaternion.rotateVector(
                  inverse,
                  AutoMovieEngineVector3.subtract(frame.translation, base.translation),
                ),
                rotation: AutoMovieEngineQuaternion.multiply(inverse, frame.rotation),
                scale: { ...frame.scale },
              },
              joint: { type: "spherical", axes: joint.axes, limit: joint.limit },
            },
          ];
        },
      ),
    };
  };
}
