import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanBodyFitFit } from "../body-fit/prepareHumanBodyFitFit";
import { prepareDisplayHumanPosture } from "../body-kinematics/prepareDisplayHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { ISupportInterval } from "../locomotion/ISupportInterval";
import { joinHumanSampledKnots } from "../posture-curves/joinHumanSampledKnots";
import type { IPrepareHumanSampledTrajectoryKnot } from "../posture-curves/IPrepareHumanSampledTrajectoryKnot";
import { HUMAN_SAMPLED_GAP } from "../posture-curves/sampling/HUMAN_SAMPLED_GAP";
import type { ISupportContactPlaced } from "../support-contacts/ISupportContactPlaced";
import type { SupportContactPlace } from "../support-contacts/SupportContactPlace";
import { prepareSupportContactForm } from "../support-contacts/prepareSupportContactForm";
import type { ISupportStationKey } from "./ISupportStationKey";
import type { ISupportStationMiss } from "./ISupportStationMiss";
import type { ISupportStationOptions } from "./ISupportStationOptions";
import type { ISupportStationSample } from "./ISupportStationSample";
import { SUPPORT_STATION_STEP } from "./SUPPORT_STATION_STEP";
import { SUPPORT_STATION_TOLERANCE } from "./SUPPORT_STATION_TOLERANCE";
import { packSupportStationPose } from "./packSupportStationPose";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Project a stationary support interval onto the points it keeps. Independent
 * limb fits can leave the shared feasible pelvis and shoulder placements.
 * Solve every retained station together and lay the solved poses on the
 * film clock. An interval that already holds its stations keeps its ordinary
 * playback, and an adjusted interval reads its prepared joint trajectory.
 */
export function prepareSupportStationInterval(
  body: IAutoMovieMotionHumanBody,
  { offset, fixed }: ISupportStationOptions,
): (
  a: ISupportStationKey,
  b: ISupportStationKey,
  contacts: readonly ISupportContactPlaced[],
  place: SupportContactPlace,
  write: ISupportInterval["write"],
) => IAutoMovieResult<ISupportInterval["write"], IAutoMovieMotionError, null> {
  const form = prepareSupportContactForm(body, false);
  const fit = prepareHumanBodyFitFit({ body });
  const display = prepareDisplayHumanPosture(body);
  const { share } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const bones: AutoMovieHumanoidBone[] = body.skeleton.bones.map(
    ({ bone }) => bone,
  );
  return (
    a: ISupportStationKey,
    b: ISupportStationKey,
    contacts: readonly ISupportContactPlaced[],
    place: SupportContactPlace,
    write: ISupportInterval["write"],
  ): IAutoMovieResult<ISupportInterval["write"], IAutoMovieMotionError, null> => {
    if (b.time <= a.time || !contacts.some(fixed)) return { success: true, value: write };
    const forms = contacts.map((contact) => ({
      ...form(contact)(place(contact)),
      fixed: fixed(contact),
    }));
    const stations: readonly IAutoMovieMotionHumanBodyFitTypes.ITarget[] = forms.flatMap(
      ({ target, fixed }) => fixed ? [target] : [],
    );
    const heldBones = preparePoseBones(
      body,
      stations.map(({ bone }) => bone),
    );
    const bearing: RegExp[] = forms.flatMap(({ bearing }) =>
      bearing === undefined ? [] : [bearing],
    );
    const holds: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = forms.map(
      ({ target, fixed }) => {
        if (!fixed) return target;
        const { normal: _normal, rotation: _rotation, ...point } = target;
        return point;
      },
    );
    const locked: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = holds.map(
      (target, i) => forms[i]!.fixed ? { ...target, required: true } : target,
    );
    const span: number = b.time - a.time;
    function nominal(t: number): IAutoMovieMotionHumanPosture {
      if (t === a.time) return a.posture;
      if (t === b.time) return b.posture;
      return write(share((t - a.time) / span), t);
    }
    function miss(pose: IAutoMoviePose): ISupportStationMiss {
      const frames: IAutoMovieResolvedBones = heldBones(pose);
      let worst: ISupportStationMiss | undefined;
      for (const { bone, point, goal } of stations) {
        const frame: IAutoMovieResolvedBone = frames[AutoMovieEngineBoneIndex[bone]]!;
        const actual: IAutoMovieVector3 = point === undefined
          ? frame.worldPosition
          : AutoMovieEngineVector3.add(
              frame.worldPosition,
              AutoMovieEngineQuaternion.rotateVector(frame.worldRotation, point),
            );
        const distance: number = AutoMovieEngineVector3.distance(goal, actual);
        if (worst === undefined || distance > worst.distance)
          worst = { distance, point: actual };
      }
      return worst!;
    }
    const first: number = Math.ceil((offset + a.time) / SUPPORT_STATION_STEP);
    const last: number = Math.floor((offset + b.time) / SUPPORT_STATION_STEP);
    const grid: number[] = Array.from({ length: Math.max(0, last - first + 1) },
      (_, i) => (first + i) * SUPPORT_STATION_STEP - offset,
    ).filter((time) => time - a.time > HUMAN_SAMPLED_GAP &&
      b.time - time > HUMAN_SAMPLED_GAP,
    );
    const times: number[] = [
      a.time,
      ...(grid.length === 0 ? [(a.time + b.time) / 2] : grid),
      b.time,
    ];
    const observed: ISupportStationSample[] = times.map((time: number): ISupportStationSample => {
      const posture: IAutoMovieMotionHumanPosture = nominal(time);
      const pose: IAutoMoviePose = display(posture);
      return { time, posture, pose, miss: miss(pose).distance };
    });
    if (observed.every(({ miss }: ISupportStationSample): boolean => miss <= SUPPORT_STATION_TOLERANCE))
      return { success: true, value: write };
    const knots: IPrepareHumanSampledTrajectoryKnot[] = [];
    for (const sample of observed) {
      const { time, posture, pose }: ISupportStationSample = sample;
      if (time === a.time || time === b.time || sample.miss <= SUPPORT_STATION_TOLERANCE) {
        knots.push({ time, position: packSupportStationPose(bones, posture, pose) });
        continue;
      }
      const preferred: IAutoMovieMotionHumanPosture = { ...posture, limbs: {} };
      const start: IAutoMovieMotionHumanPosture = {
        ...preferred,
        joints: Object.fromEntries(pose.joints.map(
          ({ bone, flexion, abduction, twist }) =>
            [bone, [flexion ?? 0, abduction ?? 0, twist ?? 0] as const],
        )),
      };
      const soft: ReturnType<typeof fit> = fit({ posture: preferred, start, targets: holds, bearing });
      const result: ReturnType<typeof fit> = soft.residuals.every(({ point }: IAutoMovieMotionHumanBodyFitTypes.IResidual, i: number): boolean =>
        !forms[i]!.fixed || point <= 1000 * SUPPORT_STATION_TOLERANCE,
      ) ? soft : fit({ posture: preferred, start: soft.posture, targets: locked, bearing });
      const placed: IAutoMoviePose = display(result.posture);
      const { distance: error, point }: ISupportStationMiss = miss(placed);
      if (error > SUPPORT_STATION_TOLERANCE)
        return refuseHumanMotion({
          kind: "reach",
          axis: "stances",
          value: 1000 * error,
          reason: `the retained material points miss by ${(1000 * error).toFixed(1)} mm at ${time.toFixed(3)} s`,
          fix: "bring the stations closer or change the stances between the holds",
        }, offset + time, point);
      knots.push({ time, position: packSupportStationPose(bones, result.posture, placed) });
    }
    const read: ReturnType<typeof joinHumanSampledKnots> = joinHumanSampledKnots(knots);
    return { success: true, value: projected };

    function projected(_w: number, t: number): IAutoMovieMotionHumanPosture {
      if (t === a.time || t === b.time) return nominal(t);
      const values: number[] = read(t);
      const joints: IAutoMovieMotionHumanPosture["joints"] = {};
      for (const [index, bone] of bones.entries()) {
        const at: number = 6 + 3 * index;
        joints[bone] = [values[at]!, values[at + 1]!, values[at + 2]!];
      }
      return {
        root: { x: values[0]!, y: values[1]!, z: values[2]! },
        yaw: values[3]!,
        pitch: values[4]!,
        roll: values[5]!,
        joints,
        limbs: {},
      };
    }
  };
}
