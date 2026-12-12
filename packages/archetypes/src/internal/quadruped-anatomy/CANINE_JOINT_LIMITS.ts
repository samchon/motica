import type { AutoMovieArchetypeEquineJointLimits } from "../../animals/AutoMovieArchetypeEquineJointLimits";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";

/**
 * The included-angle bounds of a dog's elbow, carpus, stifle and tarsus, read
 * by the bar each joint carries, for every quadruped that is not an equid.
 *
 * Passive goniometry of 20 non-sedated French Bulldogs, right and left limbs,
 * mean ± SD in degrees (Formenton et al. 2019, "Goniometric Assessment in
 * French Bulldogs", Front Vet Sci 6:424, CC BY): elbow flexion 51 ± 13 and 49 ± 12, extension
 * 174 ± 11 and 175 ± 9; carpus flexion 32 ± 7, extension 204 ± 8; stifle
 * flexion 58 ± 8 and 59 ± 10, extension 172 ± 8 and 174 ± 8; tarsus flexion
 * 40 ± 6 and 39 ± 7, extension 188 ± 7 and 188 ± 6. Each bound is both sides'
 * envelope two standard deviations past the mean, as the equine tables'
 * (`readEquineJointLimits`). The flexion closes the same side as in a horse
 * (`EQUINE_JOINT_FLEXION_SIDES`): the elbow's and the tarsus's angles on the
 * front, the carpus's and the stifle's on the back. The dm_control dog's
 * ranges, which bound the other joints, are a simulation rig's: its elbow
 * stops at an included 60 degrees and its carpus at 87.5.
 */
export const CANINE_JOINT_LIMITS: Readonly<
  Partial<
    Record<AutoMovieArchetypeQuadrupedBody.Bone, AutoMovieArchetypeEquineJointLimits.ILimits>
  >
> = (() => {
  const envelope = (
    side: AutoMovieArchetypeEquineJointLimits.ILimits["side"],
    flexion: readonly (readonly [number, number])[],
    extension: readonly (readonly [number, number])[],
  ): AutoMovieArchetypeEquineJointLimits.ILimits => ({
    side,
    flexion: Math.min(
      ...flexion.map(([mean, sd]: readonly [number, number]): number => mean - 2 * sd),
    ),
    extension: Math.max(
      ...extension.map(([mean, sd]: readonly [number, number]): number => mean + 2 * sd),
    ),
  });
  const elbow: AutoMovieArchetypeEquineJointLimits.ILimits = envelope(
    "cranial",
    [
      [51, 13],
      [49, 12],
    ],
    [
      [174, 11],
      [175, 9],
    ],
  );
  const carpus: AutoMovieArchetypeEquineJointLimits.ILimits = envelope(
    "caudal",
    [[32, 7]],
    [[204, 8]],
  );
  const stifle: AutoMovieArchetypeEquineJointLimits.ILimits = envelope(
    "caudal",
    [
      [58, 8],
      [59, 10],
    ],
    [
      [172, 8],
      [174, 8],
    ],
  );
  const tarsus: AutoMovieArchetypeEquineJointLimits.ILimits = envelope(
    "cranial",
    [
      [40, 6],
      [39, 7],
    ],
    [
      [188, 7],
      [188, 6],
    ],
  );
  return {
    leftForeRadius: elbow,
    rightForeRadius: elbow,
    leftForeCannon: carpus,
    rightForeCannon: carpus,
    leftHindTibia: stifle,
    rightHindTibia: stifle,
    leftHindCannon: tarsus,
    rightHindCannon: tarsus,
  };
})();
