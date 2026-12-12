import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineTransform,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieClampPose,
  IAutoMovieJointPose,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMoviePose,
} from "@automovie/interface";

import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { HUMAN_POSTURE_LIMBS } from "../body-kinematics/HUMAN_POSTURE_LIMBS";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { prepareRefitHumanPosture } from "../body-kinematics/prepareRefitHumanPosture";
import type { IPreparedPostureClosed } from "./IPreparedPostureClosed";
import { nearPrepared } from "./nearPrepared";
import type { IJoint } from "./prepare-plant-prepared-posture/IJoint";
import type { IPlanted } from "./prepare-plant-prepared-posture/IPlanted";
import { prepareMixPreparedJoint } from "./prepareMixPreparedJoint";

/**
 * Clamp a posture into the body's range and place its planted limbs again at
 * the fit just shown, the last stage of an animation system's foot placement
 * (ozz-animation 744eb9d, samples/foot_ik/sample_foot_ik.cc), so neither the
 * clamp nor what was laid since moves a plant.
 *
 * Where nothing was laid since the goals were solved (`plain`), every joint
 * whose clamp gives its record back is kept, and limbs the clamp left as their
 * fit wrote them keep it.
 */
export function preparePlantPreparedPosture(
  body: IAutoMovieMotionHumanBody,
  refit: ReturnType<typeof prepareRefitHumanPosture> =
    prepareRefitHumanPosture(body),
): (
  posture: IAutoMovieMotionHumanPosture,
  closed: readonly IPreparedPostureClosed[],
  plain: boolean,
) => IPlanted {
  const { id, bones }: IAutoMovieMotionHumanBody["skeleton"] = body.skeleton;
  const boneCount: number = bones.length;
  const boneNames: AutoMovieHumanoidBone[] =
    new Array<AutoMovieHumanoidBone>(boneCount);
  const boneSettled: Uint8Array = new Uint8Array(boneCount);
  const boneLimbMask: Uint8Array = new Uint8Array(boneCount);
  const joints: IJoint[] = [];
  const projectJoint: IAutoMovieClampPose.IJoints = body.projection.joints;
  const projectValues: IAutoMovieClampPose.IJoints["values"] =
    projectJoint.values;
  const standardProjection: boolean = projectValues === body.projection.values;
  const zeroTuple: readonly [number, number, number] = Object.freeze([0, 0, 0]);
  let neutralUnchanged: boolean = true;
  for (let i: number = 0; i < boneCount; ++i) {
    const bone: AutoMovieHumanoidBone = bones[i]!.bone;
    const boneIdx: number = AutoMovieEngineBoneIndex[bone];
    const channel: string = motionHumanChannel(bone);
    let limb: AutoMovieHumanLimb | undefined;
    let mask: number = 0;
    for (let l: number = 0; l < HUMAN_POSTURE_LIMBS.length; ++l) {
      if (HUMAN_POSTURE_LIMBS[l] === channel) {
        limb = HUMAN_POSTURE_LIMBS[l];
        mask = 1 << l;
        break;
      }
    }
    const settled: boolean = body.settled.includes(bone);
    boneNames[i] = bone;
    boneSettled[i] = settled ? 1 : 0;
    boneLimbMask[i] = mask;
    joints[boneIdx] = {
      limb,
      settled,
      write: prepareMixPreparedJoint(body, bone, limb !== undefined),
    };
    if (standardProjection && neutralUnchanged) {
      const kept: IAutoMovieJointPose = projectValues(bone, 0, 0, 0);
      if (
        !(
          kept.bone === bone &&
          Object.is(kept.flexion, 0) &&
          Object.is(kept.abduction, 0) &&
          Object.is(kept.twist, 0)
        )
      ) {
        neutralUnchanged = false;
      }
    }
  }
  const canUseNeutralFastPath: boolean = standardProjection && neutralUnchanged;
  // Reusable probe avoids per-joint IAutoMovieJointPose allocation whenever
  // the ROM clamp accepts the joint untouched and returns the input reference.
  const probe: {
    bone: AutoMovieHumanoidBone;
    flexion: number;
    abduction: number;
    twist: number;
  } = {
    bone: boneNames[0] ?? "hips",
    flexion: 0,
    abduction: 0,
    twist: 0,
  };
  let probeBusy: boolean = false;
  function pose(posture: IAutoMovieMotionHumanPosture): IAutoMoviePose {
    const poseJoints: IAutoMovieJointPose[] =
      new Array<IAutoMovieJointPose>(boneCount);
    for (let i: number = 0; i < boneCount; ++i) {
      const bone: AutoMovieHumanoidBone = boneNames[i]!;
      const tuple: readonly [number, number, number] | undefined =
        posture.joints[bone];
      poseJoints[i] = {
        bone,
        flexion: tuple !== undefined ? tuple[0] : 0,
        abduction: tuple !== undefined ? tuple[1] : 0,
        twist: tuple !== undefined ? tuple[2] : 0,
      };
    }
    return {
      skeleton: id,
      root: AutoMovieEngineTransform.of(
        posture.root,
        humanPostureHeading(posture),
      ),
      joints: poseJoints,
    };
  }
  return (
    posture: IAutoMovieMotionHumanPosture,
    closed: readonly IPreparedPostureClosed[],
    plain: boolean,
  ): IPlanted => {
    const placed: IAutoMovieMotionHumanPosture["joints"] = {};
    let changedLimbMask: number = 0;
    if (plain || standardProjection) {
      const sourceJoints: IAutoMovieMotionHumanPosture["joints"] =
        posture.joints;
      const useProbe: boolean = standardProjection && !probeBusy;
      if (useProbe) probeBusy = true;
      try {
        for (let i: number = 0; i < boneCount; ++i) {
          const bone: AutoMovieHumanoidBone = boneNames[i]!;
          const tuple: readonly [number, number, number] | undefined =
            sourceJoints[bone];
          if (plain && boneSettled[i] === 1) {
            placed[bone] = tuple ?? zeroTuple;
            continue;
          }
          const f: number = tuple !== undefined ? tuple[0] : 0;
          const a: number = tuple !== undefined ? tuple[1] : 0;
          const tw: number = tuple !== undefined ? tuple[2] : 0;
          if (
            canUseNeutralFastPath &&
            f === 0 &&
            a === 0 &&
            tw === 0 &&
            1 / f > 0 &&
            1 / a > 0 &&
            1 / tw > 0
          ) {
            placed[bone] = tuple ?? zeroTuple;
            continue;
          }
          let kept: IAutoMovieJointPose;
          if (useProbe) {
            probe.bone = bone;
            probe.flexion = f;
            probe.abduction = a;
            probe.twist = tw;
            kept = projectJoint(probe);
            if (kept === probe) {
              placed[bone] = tuple ?? zeroTuple;
              continue;
            }
          } else {
            kept = projectValues(bone, f, a, tw);
          }
          if (
            kept.bone === bone &&
            Object.is(kept.flexion, f) &&
            Object.is(kept.abduction, a) &&
            Object.is(kept.twist, tw)
          ) {
            placed[bone] = tuple ?? zeroTuple;
          } else {
            placed[bone] = [
              kept.flexion ?? 0,
              kept.abduction ?? 0,
              kept.twist ?? 0,
            ];
            changedLimbMask |= boneLimbMask[i]!;
          }
        }
      } finally {
        if (useProbe) probeBusy = false;
      }
    } else {
      const clamped: IAutoMoviePose = body.projection(pose(posture));
      for (let i: number = 0; i < clamped.joints.length; ++i) {
        const joint: IAutoMovieJointPose = clamped.joints[i]!;
        placed[joint.bone] = [
          joint.flexion ?? 0,
          joint.abduction ?? 0,
          joint.twist ?? 0,
        ];
      }
    }
    const written: IAutoMovieMotionHumanPosture = {
      ...posture,
      joints: placed,
    };
    let admission: IPlanted["admission"];
    const planted: IAutoMovieMotionHumanResolveHumanPosture.ISeeded["seeds"] =
      {};
    for (let c: number = 0; c < closed.length; ++c) {
      const { plants, seeds, near, bare, weight }: IPreparedPostureClosed =
        closed[c]!;
      Object.assign(planted, seeds);
      let plantsMask: number = 0;
      let allSeeded: boolean = true;
      for (let l: number = 0; l < HUMAN_POSTURE_LIMBS.length; ++l) {
        const limb: AutoMovieHumanLimb = HUMAN_POSTURE_LIMBS[l]!;
        if (plants[limb] !== undefined) {
          plantsMask |= 1 << l;
          if (seeds[limb] === undefined) allSeeded = false;
        }
      }
      if (
        plantsMask === 0 ||
        (plain && bare && allSeeded && (changedLimbMask & plantsMask) === 0)
      )
        continue;
      const fitted: IAutoMovieMotionHumanResolveHumanPosture.ISeeded = refit(
        pose(written),
        plants,
        near ?? nearPrepared(seeds),
      );
      if (fitted.admission !== undefined) {
        const errors: readonly IAutoMovieMotionError[] = [
          ...(admission?.success === false ? admission.errors : []),
          ...(fitted.admission.success ? [] : fitted.admission.errors),
        ];
        const warnings: readonly IAutoMovieMotionError[] = [
          ...(admission?.warnings ?? []), ...(fitted.admission.warnings ?? []),
        ];
        admission = errors.length === 0
          ? { success: true, value: null, warnings }
          : { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
      }
      Object.assign(planted, fitted.seeds);
      const fittedJoints: readonly IAutoMovieJointPose[] = fitted.pose.joints;
      for (let j: number = 0; j < fittedJoints.length; ++j) {
        const joint: IAutoMovieJointPose = fittedJoints[j]!;
        const { limb, write }: IJoint =
          joints[AutoMovieEngineBoneIndex[joint.bone]]!;
        if (limb !== undefined && plants[limb] !== undefined)
          placed[joint.bone] = write(
            placed[joint.bone],
            [joint.flexion ?? 0, joint.abduction ?? 0, joint.twist ?? 0],
            weight,
          );
      }
    }
    return admission === undefined
      ? { posture: written, seeds: planted }
      : { posture: written, seeds: planted, admission };
  };
}
