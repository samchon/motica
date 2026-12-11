import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanLimits,
} from "@automovie/interface";

import { GET_UP_POSES } from "../floor-support/recovery/GET_UP_POSES";
import { MAT_POSES } from "./MAT_POSES";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

import type { IMatSalutationPoses } from "./IMatSalutationPoses";

/**
 * The sun salutation's four postures at the ends of the performer's own
 * ranges, as Iyengar's techniques direct (Light on Yoga, 1966), in the order
 * Jois's Surya Namaskara A takes them (Yoga Mala, 1999):
 *
 * - `raised`: standing with both straight arms at the shoulders' full flexion
 *   overhead (Urdhva Hastasana);
 * - `folded`: the standing forward bend on straight legs (Uttanasana), the
 *   pelvis pitched over upright thighs by the hips' flexion as far as the
 *   pike folds straight legs, since the limits give the hip's range with no
 *   coupling to the knee, and a straight-legged fold to the hips' full
 *   flexion overreaches the hamstrings of an untrained body. The lumbar
 *   spine and the chest share the rest of the trunk's hang by their ranges,
 *   and the arms hang from the shoulders toward the floor, where the palms
 *   are set flat;
 * - `upward`: the upward dog on the palms and toes, with the hips at their
 *   full extension and the legs level. The lumbar spine, the chest and the
 *   neck are at their full extension, and the straight arms are plumb under
 *   the shoulders (Urdhva Mukha Svanasana);
 * - `downward`: the downward dog on the pike's legs and pitch, the straight
 *   arms at the shoulders' full flexion in line with the trunk (Adho Mukha
 *   Svanasana). The heels stay where the pike leaves them: lowering them
 *   folds straight legs further at the hips than the hamstrings let an
 *   untrained body, and the limits give the hip's range with no coupling to
 *   the knee.
 *
 * @param limits The performer's joint ranges.
 * @returns The four postures, or `parameter` findings on `body` when the body
 *   leaves free a range these postures reach the end of: a free range has no
 *   end (`IAutoMovieMotionHumanLimits`: an absent bone, or `-Infinity` to
 *   `Infinity`).
 */
export function matSalutationPoses(
  limits: IAutoMovieMotionHumanLimits,
): IAutoMovieResult<IMatSalutationPoses, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  function end(bone: AutoMovieHumanoidBone, side: "maximum" | "minimum"): number | undefined {
    const value: number | undefined = limits.joints[bone]?.flexion[side];
    // A free flexion range has no endpoint in the requested direction.
    if (value === undefined || value === (side === "maximum" ? Infinity : -Infinity)) {
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: "body",
        value: bone,
        reason: `the sun salutation needs the ${side} flexion of ${bone}, which this body leaves free`,
        fix: "give the body a bounded range for that joint",
      }));
      return undefined;
    }
    return value;
  }
  const left: number | undefined = end("leftUpperArm", "maximum");
  const right: number | undefined = end("rightUpperArm", "maximum");
  const spine: number | undefined = end("spine", "minimum");
  const chest: number | undefined = end("chest", "minimum");
  const neck: number | undefined = end("neck", "minimum");
  const leftExtension: number | undefined = end("leftUpperLeg", "minimum");
  const rightExtension: number | undefined = end("rightUpperLeg", "minimum");
  const leftFlexion: number | undefined = end("leftUpperLeg", "maximum");
  const rightFlexion: number | undefined = end("rightUpperLeg", "maximum");
  const lumbar: number | undefined = end("spine", "maximum");
  const thoracic: number | undefined = end("chest", "maximum");
  if (left === undefined || right === undefined || spine === undefined ||
      chest === undefined || neck === undefined || leftExtension === undefined ||
      rightExtension === undefined || leftFlexion === undefined ||
      rightFlexion === undefined || lumbar === undefined || thoracic === undefined)
    return { success: false, value: null, errors };
  // Both hips reach the smaller extension, so the legs stay together.
  const extended: number = Math.max(leftExtension, rightExtension);
  const spread: number = MAT_POSES.plank.joints.leftUpperArm![1];
  const overhead: IAutoMovieMotionHumanLieDown.IPose["joints"] = {
    leftUpperArm: [left, 0, 0],
    rightUpperArm: [right, 0, 0],
    leftLowerArm: [0, 0, 0],
    rightLowerArm: [0, 0, 0],
  };
  // The legs lie level, so the pelvis pitches by their extension from it,
  // and the chest above it by the spine's and chest's own; straight arms
  // plumb under the shoulders flex by the chest's pitch.
  const pelvis: number = 90 + extended;
  const plumb: number = pelvis + spine + chest;
  // Folded, the pelvis pitches by the hips' flexion over upright thighs, no
  // further than the pike folds straight legs, and the spine and the chest
  // share the rest of a half turn by their ranges, so the trunk hangs as near
  // plumb as they reach; arms hanging plumb flex by the trunk's whole pitch.
  const hips: number = Math.min(
    leftFlexion,
    rightFlexion,
    MAT_POSES.pike.joints.leftUpperLeg![0],
  );
  const bend: number = Math.min(Math.max(0, 180 - hips), lumbar + thoracic);
  const hang: number = hips + bend;
  const value: IMatSalutationPoses = {
    raised: {
      ...GET_UP_POSES.stood,
      joints: { ...GET_UP_POSES.stood.joints, ...overhead },
    },
    folded: {
      pitch: hips,
      roll: 0,
      joints: {
        ...MAT_POSES.plank.joints,
        spine: [(bend * lumbar) / (lumbar + thoracic), 0, 0],
        chest: [(bend * thoracic) / (lumbar + thoracic), 0, 0],
        leftUpperArm: [Math.min(left, hang), 5, 0],
        rightUpperArm: [Math.min(right, hang), 5, 0],
        leftUpperLeg: [hips, 0, 0],
        rightUpperLeg: [hips, 0, 0],
        leftToes: [0, 0, 0],
        rightToes: [0, 0, 0],
      },
    },
    upward: {
      pitch: pelvis,
      roll: 0,
      joints: {
        ...MAT_POSES.plank.joints,
        spine: [spine, 0, 0],
        chest: [chest, 0, 0],
        neck: [neck, 0, 0],
        leftUpperArm: [plumb, spread, 0],
        rightUpperArm: [plumb, spread, 0],
        leftUpperLeg: [extended, 0, 0],
        rightUpperLeg: [extended, 0, 0],
      },
    },
    downward: {
      ...MAT_POSES.pike,
      joints: { ...MAT_POSES.pike.joints, ...overhead },
    },
  };
  return { success: true, value };
}
