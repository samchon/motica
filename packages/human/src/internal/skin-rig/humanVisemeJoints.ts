import type {
  AutoMovieSkinJoint,
  AutoMovieViseme,
  IAutoMovieHumanTongueMotion,
  IAutoMovieHumanTonguePose,
  IAutoMovieVisemeJoint,
} from "@automovie/interface";

import type { IHumanJawRig } from "./IHumanJawRig";
import type { IHumanVisemeTongue } from "./IHumanVisemeTongue";

/**
 * The joints a Human's visemes move (`IAutoMovieModel.visemeJoints`): each
 * viseme's jaw turn, and the tongue helpers' motions under its tongue pose,
 * each field's motions at the field's magnitude summed per helper, as RigLogic
 * sums a joint's control deltas and as `humanTonguePosePrepare` reads a pose.
 *
 * @param jaws Each viseme's jaw motion, `viseme_<name>`
 *   (`deriveHumanVisemeJaws`).
 * @param tongues The contact visemes' tongue poses (`solveHumanVisemeTongues`).
 * @param motions The tongue fields' motions of the helpers.
 * @returns The viseme joints, a viseme's jaw before its helpers.
 */
export function humanVisemeJoints(
  jaws: readonly IHumanJawRig.IMotion[],
  tongues: readonly IHumanVisemeTongue[],
  motions: readonly IAutoMovieHumanTongueMotion[],
): IAutoMovieVisemeJoint[] {
  const joints: IAutoMovieVisemeJoint[] = [];
  for (const jaw of jaws) {
    const viseme: AutoMovieViseme = jaw.channel.slice("viseme_".length) as AutoMovieViseme;
    joints.push({
      viseme,
      joint: "jaw",
      flexion: jaw.flexion,
      abduction: jaw.abduction,
      twist: jaw.twist,
    });
  }
  for (const tongue of tongues) {
    const sums: Map<AutoMovieSkinJoint, number[]> = new Map();
    for (const motion of motions) {
      const value: number = tongue.pose[motion.field as keyof IAutoMovieHumanTonguePose] ?? 0;
      if (Math.sign(value) !== motion.direction) continue;
      const w: number = Math.abs(value);
      const sum: number[] = sums.get(motion.joint) ?? [0, 0, 0, 0, 0, 0];
      sum[0] += w * motion.flexion;
      sum[1] += w * motion.abduction;
      sum[2] += w * motion.twist;
      sum[3] += w * (motion.translation?.x ?? 0);
      sum[4] += w * (motion.translation?.y ?? 0);
      sum[5] += w * (motion.translation?.z ?? 0);
      sums.set(motion.joint, sum);
    }
    for (const [joint, sum] of sums) {
      if (sum.every((v: number): boolean => v === 0)) continue;
      joints.push({
        viseme: tongue.viseme,
        joint,
        flexion: sum[0]!,
        abduction: sum[1]!,
        twist: sum[2]!,
        translation: { x: sum[3]!, y: sum[4]!, z: sum[5]! },
      });
    }
  }
  return joints;
}
