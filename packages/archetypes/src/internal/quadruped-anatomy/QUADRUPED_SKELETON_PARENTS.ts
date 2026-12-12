import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { QUADRUPED_SCAPULA_BONES } from "./QUADRUPED_SCAPULA_BONES";

/**
 * Each bone's parent in the quadruped skeleton, none for the trunk: the
 * hindquarters, the neck and both shoulder blades hang from the trunk, the
 * head from the neck, the jaw, the lip and the ears from the head, each caudal
 * bar from the one before it (the first from the hindquarters), each limb's
 * uppermost bone from its shoulder blade or the hindquarters, and every other
 * limb bone from the one above it.
 */
export const QUADRUPED_SKELETON_PARENTS: Readonly<
  Record<AutoMovieArchetypeQuadrupedBody.Bone, AutoMovieArchetypeQuadrupedBody.Bone | null>
> = Object.fromEntries([
  ["trunk", null],
  ["hindquarters", "trunk"],
  ["neck", "trunk"],
  ["head", "neck"],
  ...AutoMovieArchetypeQuadrupedBody.FACE.map(
    (bone: AutoMovieArchetypeQuadrupedBody.Bone): [AutoMovieArchetypeQuadrupedBody.Bone, AutoMovieArchetypeQuadrupedBody.Bone] => [bone, "head"],
  ),
  ...AutoMovieArchetypeQuadrupedBody.TAIL.map(
    (bone: AutoMovieArchetypeQuadrupedBody.Bone, index: number): [AutoMovieArchetypeQuadrupedBody.Bone, AutoMovieArchetypeQuadrupedBody.Bone] => [
      bone,
      index === 0 ? "hindquarters" : AutoMovieArchetypeQuadrupedBody.TAIL[index - 1]!,
    ],
  ),
  [QUADRUPED_SCAPULA_BONES.leftFore, "trunk"],
  [QUADRUPED_SCAPULA_BONES.rightFore, "trunk"],
  ...AutoMovieArchetypeQuadrupedBody.LIMBS.flatMap(
    (limb: AutoMovieArchetypeQuadrupedBody.Limb): [AutoMovieArchetypeQuadrupedBody.Bone, AutoMovieArchetypeQuadrupedBody.Bone][] =>
      AutoMovieArchetypeQuadrupedBody.BONES[limb].map(
        (bone: AutoMovieArchetypeQuadrupedBody.Bone, index: number): [AutoMovieArchetypeQuadrupedBody.Bone, AutoMovieArchetypeQuadrupedBody.Bone] => [
          bone,
          index > 0
            ? AutoMovieArchetypeQuadrupedBody.BONES[limb][index - 1]!
            : limb === "leftFore" || limb === "rightFore"
              ? QUADRUPED_SCAPULA_BONES[limb]
              : "hindquarters",
        ],
      ),
  ),
]) as Record<AutoMovieArchetypeQuadrupedBody.Bone, AutoMovieArchetypeQuadrupedBody.Bone | null>;
