import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  IAutoMovieClampPose,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieJointMotion,
  IAutoMovieJointPose,
  IAutoMoviePose,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

import { clampHelperPose } from "../helper-joints/clampHelperPose";
import { prepareClampJointToSkeleton } from "../joint-rom/prepareClampJointToSkeleton";

/**
 * Prepare the sum of weighted joint motions onto a pose, as RigLogic sums the
 * deltas its controls give a joint.
 *
 * Motion `i` at weight `w[i]` adds `w[i]` times its angles to its joint's pose
 * angles, a null angle read as zero, and a helper's slide `w[i]` times its
 * translation. Each joint a nonzero weight moved is clamped to its
 * constraint, a humanoid bone's ROM or a helper's ranges, and a joint the pose
 * does not author joins it.
 *
 * @param skeleton The skeleton, with the bones' ROM and the helpers.
 * @param motions Each motion at weight 1.
 * @returns The sum onto a pose of one weight per motion; the pose itself when
 *   no weight moves a joint.
 */
export function prepareAddJointMotions(
  skeleton: IAutoMovieSkeleton,
  motions: readonly IAutoMovieJointMotion[],
): (pose: IAutoMoviePose, weights: readonly number[]) => IAutoMoviePose {
  const helpers: Map<AutoMovieSkinJoint, IAutoMovieHelperBone> = new Map(
    (skeleton.helpers ?? []).map(
      (helper: IAutoMovieHelperBone): [AutoMovieSkinJoint, IAutoMovieHelperBone] => [
        helper.bone,
        helper,
      ],
    ),
  );
  const joints: ISum[] = [];
  const slots: Map<AutoMovieSkinJoint, ISum> = new Map();
  motions.forEach((motion: IAutoMovieJointMotion, index: number): void => {
    let sum: ISum | undefined = slots.get(motion.joint);
    if (sum === undefined) {
      sum = {
        joint: motion.joint,
        helper: helpers.get(motion.joint) ?? null,
        terms: [],
        moved: false,
        flexion: 0,
        abduction: 0,
        twist: 0,
        translation: { x: 0, y: 0, z: 0 },
      };
      slots.set(motion.joint, sum);
      joints.push(sum);
    }
    sum.terms.push({ index, motion });
  });
  const clamp: IAutoMovieClampPose.IJoints =
    prepareClampJointToSkeleton(skeleton);

  return (pose: IAutoMoviePose, weights: readonly number[]): IAutoMoviePose => {
    let moved: boolean = false;
    for (const sum of joints) {
      sum.moved = false;
      sum.flexion = 0;
      sum.abduction = 0;
      sum.twist = 0;
      sum.translation.x = 0;
      sum.translation.y = 0;
      sum.translation.z = 0;
      for (const { index, motion } of sum.terms) {
        const w: number = weights[index] ?? 0;
        if (w === 0) continue;
        sum.moved = true;
        sum.flexion += w * motion.flexion;
        sum.abduction += w * motion.abduction;
        sum.twist += w * motion.twist;
        if (motion.translation !== undefined && motion.translation !== null) {
          sum.translation.x += w * motion.translation.x;
          sum.translation.y += w * motion.translation.y;
          sum.translation.z += w * motion.translation.z;
        }
      }
      if (sum.moved) moved = true;
    }
    if (!moved) return pose;

    const done: Set<AutoMovieSkinJoint> = new Set();
    const bones: IAutoMovieJointPose[] = pose.joints.map(
      (joint: IAutoMovieJointPose): IAutoMovieJointPose => {
        const sum: ISum | undefined = slots.get(joint.bone);
        if (sum === undefined || !sum.moved) return joint;
        done.add(joint.bone);
        return clamp.values(
          joint.bone,
          add(joint.flexion, sum.flexion),
          add(joint.abduction, sum.abduction),
          add(joint.twist, sum.twist),
        );
      },
    );
    const helperPoses: IAutoMovieHelperPose[] = (pose.helpers ?? []).map(
      (helper: IAutoMovieHelperPose): IAutoMovieHelperPose => {
        const sum: ISum | undefined = slots.get(helper.bone);
        if (sum === undefined || !sum.moved || sum.helper === null)
          return helper;
        done.add(helper.bone);
        return clampHelperPose(sum.helper, moveHelper(helper, sum));
      },
    );
    for (const sum of joints) {
      if (!sum.moved || done.has(sum.joint)) continue;
      if (sum.helper === null)
        bones.push(
          clamp.values(
            sum.joint as AutoMovieHumanoidBone,
            add(null, sum.flexion),
            add(null, sum.abduction),
            add(null, sum.twist),
          ),
        );
      else
        helperPoses.push(
          clampHelperPose(
            sum.helper,
            moveHelper(
              {
                bone: sum.joint as AutoMovieSkinHelperBone,
                flexion: null,
                abduction: null,
                twist: null,
              },
              sum,
            ),
          ),
        );
    }
    return {
      ...pose,
      joints: bones,
      ...(helperPoses.length === 0 && pose.helpers === undefined
        ? {}
        : { helpers: helperPoses }),
    };
  };
}

interface ISum {
  joint: AutoMovieSkinJoint;
  helper: IAutoMovieHelperBone | null;
  terms: { index: number; motion: IAutoMovieJointMotion }[];
  moved: boolean;
  flexion: number;
  abduction: number;
  twist: number;
  translation: IAutoMovieVector3;
}

function add(angle: number | null, turn: number): number | null {
  return angle === null && turn === 0 ? null : (angle ?? 0) + turn;
}

function moveHelper(
  helper: IAutoMovieHelperPose,
  sum: ISum,
): IAutoMovieHelperPose {
  const own: IAutoMovieVector3 | null | undefined = helper.translation;
  const slid: boolean =
    sum.translation.x !== 0 || sum.translation.y !== 0 || sum.translation.z !== 0;
  return {
    bone: helper.bone,
    flexion: add(helper.flexion, sum.flexion),
    abduction: add(helper.abduction, sum.abduction),
    twist: add(helper.twist, sum.twist),
    ...(slid
      ? {
          translation: {
            x: (own?.x ?? 0) + sum.translation.x,
            y: (own?.y ?? 0) + sum.translation.y,
            z: (own?.z ?? 0) + sum.translation.z,
          },
        }
      : own === undefined
        ? {}
        : { translation: own }),
  };
}
