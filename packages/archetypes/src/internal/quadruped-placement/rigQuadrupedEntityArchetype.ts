import type {
  AutoMovieQuadrupedLink,
  IAutoMovieArticulatedRig,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { prepareOfQuadrupedSkeletonArchetype } from "../quadruped-anatomy/prepareOfQuadrupedSkeletonArchetype";
import { linkQuadrupedEntityBone } from "./linkQuadrupedEntityBone";

/**
 * An animal's skeleton as its entity's rig: the closed link vocabulary's
 * bones with their joints, each other bone left to ride its link rigidly.
 */
export function rigQuadrupedEntityArchetype(
  animal: Pick<AutoMovieArchetype, "id" | "archetype" | "record" | "parts">,
): IAutoMovieArticulatedRig<AutoMovieQuadrupedLink> {
  const skeleton: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone> =
    prepareOfQuadrupedSkeletonArchetype(animal)(animal);
  return {
    ...skeleton,
    bones: skeleton.bones.flatMap(
      (
        bone: IAutoMovieArticulatedRig.IBone<AutoMovieArchetypeQuadrupedBody.Bone>,
      ): IAutoMovieArticulatedRig.IBone<AutoMovieQuadrupedLink>[] => {
        const link: AutoMovieQuadrupedLink = linkQuadrupedEntityBone(bone.bone);
        return link === bone.bone
          ? [
              {
                ...bone,
                bone: link,
                parent:
                  bone.parent === null ? null : linkQuadrupedEntityBone(bone.parent),
              },
            ]
          : [];
      },
    ),
  };
}
