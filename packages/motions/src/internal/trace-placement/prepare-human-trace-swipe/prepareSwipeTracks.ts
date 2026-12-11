import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineEnvelope,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_PATH_FINEST } from "../../action-preparation/HUMAN_PATH_FINEST";
import { prepareAssembleHumanPosture } from "../../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareHumanHandAlignment } from "../../hand-kinematics/prepareHumanHandAlignment";
import { prepareHumanHandSurface } from "../../hand-kinematics/prepareHumanHandSurface";
import { prepareLayPreparedLimb } from "../../prepared-track-sampling/prepareLayPreparedLimb";
import { prepareWritePreparedJoint } from "../../prepared-track-sampling/prepareWritePreparedJoint";
import type { IHumanLimbKey } from "../../prepared-tracks/IHumanLimbKey";
import { prepareHumanJointTrack } from "../../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanLimbTrackResult } from "../../prepared-tracks/prepareHumanLimbTrackResult";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { IPad } from "./IPad";
import type { IScreen } from "./IScreen";
import type { ISwipe } from "./ISwipe";
import type { ISwipeCrossing } from "./ISwipeCrossing";
import type { ISwipeKey } from "./ISwipeKey";
import type { ISwipeRead } from "./ISwipeRead";
import type { ISwipeRest } from "./ISwipeRest";
import type { ISwipeTracks } from "./ISwipeTracks";
import { SWIPE_FACING } from "./SWIPE_FACING";
import { SWIPE_TURNS } from "./SWIPE_TURNS";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Fit one in-plane wrist turn for the entire sweep. A key fit can return a
 * swivel after projecting an unattainable wrist turn, so read the same
 * clamped arm and distal pad that playback uses before publishing contact.
 */
export function prepareSwipeTracks(
  context: IAutoMovieMotionHumanActionContext,
  props: ISwipe,
  screen: IScreen,
  { pad, digits, offset, normal, readPad }: IPad,
): IAutoMovieResult<ISwipeTracks, IAutoMovieMotionError, null> {
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const { side, start, end }: ISwipe = props;
  const limb: AutoMovieHumanLimb = `${side}Arm`;
  const forearm: AutoMovieHumanoidBone = `${side}LowerArm`;
  const elbow: number = AutoMovieEngineBoneIndex[forearm];
  const readElbow: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    [forearm],
  );
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(
      context,
      props.travel === undefined ? undefined : props.duration,
    );
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const flat: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const joint of digits)
    flat[joint.bone] = [
      joint.flexion ?? 0,
      joint.abduction ?? 0,
      joint.twist ?? 0,
    ];
  const at: (share: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(screen.first, screen.last);
  const smooth: (share: number) => number =
    AutoMovieEngineEnvelope.prepareSmoother();
  // Read the fitted endpoints first, then the interior quarters. The posture
  // beneath each read is independent of the candidate wrist turn.
  const warnings: IAutoMovieMotionError[] = [];
  function observe(time: number): ReturnType<typeof beneath> {
    const measured: ReturnType<typeof beneath> = beneath(time);
    if (!measured.success) return withContactWarnings(measured, { warnings });
    if (measured.warnings !== undefined) warnings.push(...measured.warnings);
    return measured;
  }
  const reads: ISwipeRead[] = [];
  for (const share of [0, 1, 0.25, 0.5, 0.75]) {
    const time: number = share === 1 ? end : start + share * (end - start);
    const observed: ReturnType<typeof observe> = observe(time);
    if (!observed.success) return observed;
    reads.push({ time, posture: observed.value, target: at(smooth(share)) });
  }
  const settled: IAutoMoviePose | undefined = context.beneath?.length
    ? undefined
    : entry.pose.root === null
      ? assemble(reads[0]!.posture).pose
      : entry.pose;
  const settledElbow: IAutoMovieVector3 | undefined =
    settled === undefined
      ? undefined
      : readElbow(settled)[elbow]!.worldPosition;
  const endpoints: readonly ISwipeKey[] = reads.slice(0, 2).map(
    (read: ISwipeRead): ISwipeKey => {
      const pose: IAutoMoviePose = settled ?? assemble(read.posture).pose;
      return {
        ...read,
        pose,
        bend: settledElbow ?? readElbow(pose)[elbow]!.worldPosition,
      };
    },
  );
  const wrist: number = AutoMovieEngineBoneIndex[`${side}Hand`];
  const rests: ISwipeRest[] = [];
  for (const time of props.travel ?? []) {
    const observed: ReturnType<typeof observe> = observe(time);
    if (!observed.success) return observed;
    const posture: IAutoMovieMotionHumanPosture = observed.value;
    const pose: IAutoMoviePose = settled ?? assemble(posture).pose;
    const bones: IAutoMovieResolvedBones = readPad(pose);
    const hand: IAutoMovieResolvedBone = bones[wrist]!;
    const depth: number = glassDepth(bones);
    if (depth > AutoMovieEngineFilmTolerance.RIGID)
      return glassSide({ time, depth });
    rests.push({
      posture,
      key: {
        type: "stop",
        time,
        pose,
        goal: {
          point: hand.worldPosition,
          rotation: hand.worldRotation,
          bend: settledElbow ?? readElbow(pose)[elbow]!.worldPosition,
        },
      },
    });
  }
  const approach: ISwipeRest | undefined = rests[0];
  const withdrawn: ISwipeRest | undefined = rests[1];
  const from: number = approach?.key.time ?? start;
  const to: number = withdrawn?.key.time ?? end;
  const fingers: readonly IAutoMovieMotionHumanPreparedJoint[] = digits.map(
    ({ bone }): IAutoMovieMotionHumanPreparedJoint => {
      const [x, y, z] = flat[bone]!;
      const value: IAutoMovieVector3 = { x, y, z };
      const angles: Parameters<typeof prepareHumanJointTrack>[0]["angles"] =
        approach === undefined || withdrawn === undefined
          ? [{ type: "stop", time: start, value }]
          : [
              restAngles(approach),
              { type: "stop", time: start, value },
              { type: "stop", time: end, value },
              restAngles(withdrawn),
            ];
      return prepareHumanJointTrack({
        bone,
        start: from,
        end: to,
        blend: "replace",
        angles,
      });

      function restAngles({ key, posture }: ISwipeRest): (typeof angles)[number] {
        const [x, y, z] = posture.joints[bone] ?? [0, 0, 0];
        return { type: "stop", time: key.time, value: { x, y, z } };
      }
    },
  );
  const writeFingers: readonly ReturnType<typeof prepareWritePreparedJoint>[] =
    approach === undefined
      ? []
      : fingers.map((track) => prepareWritePreparedJoint(body, track));
  const preferred: IAutoMovieQuaternion = prepareHumanHandAlignment({
    normal,
    forward: offset,
  })({ normal: screen.inward, forward: screen.forward });
  const roll: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
    AutoMovieEngineQuaternion.prepareAxisAngle(normal);
  let rejected: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
  let travelled: ISwipeCrossing | undefined;
  let fitted: boolean = false;
  for (const turn of SWIPE_TURNS) {
    const rotation: IAutoMovieQuaternion =
      turn === 0
        ? preferred
        : AutoMovieEngineQuaternion.multiply(preferred, roll(turn));
    const place: ReturnType<typeof prepareHumanHandSurface> =
      prepareHumanHandSurface(offset, rotation);
    const keys: readonly IHumanLimbKey[] = endpoints.map(
      ({ time, target, pose, bend }: ISwipeKey): IHumanLimbKey => ({
        type: "stop",
        time,
        pose,
        goal: {
          ...place(target),
          bend,
          reach: "exact",
          freedom: { type: "fixed" },
        },
      }),
    );
    const prepared: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      body,
      limb,
      start: from,
      end: to,
      keys:
        approach === undefined || withdrawn === undefined
          ? keys
          : [approach.key, ...keys, withdrawn.key],
      command: "AutoMovieMotionHumanTrace.swipe",
      ...(context.work === undefined ? {} : { work: context.work }),
    });
    if (!prepared.success) {
      if (prepared.errors.some(({ kind }: IAutoMovieMotionError): boolean => kind !== "reach")) return withContactWarnings(prepared, { warnings });
      rejected ??= prepared;
      continue;
    }
    let arm: IAutoMovieMotionHumanPreparedLimb = prepared.value;
    fitted = true;
    const lay: ReturnType<typeof prepareLayPreparedLimb> =
      prepareLayPreparedLimb(body, arm);
    const seated: boolean = reads.every(
      ({ time, posture, target }: ISwipeRead): boolean => {
        const laid: IAutoMovieMotionHumanPosture = lay(time, [], posture);
        const shown: IAutoMoviePose = assemble({
          ...laid,
          joints: { ...laid.joints, ...flat },
        }).pose;
        const actual: IAutoMovieMotionHumanHand.IFrame = pad.read(readPad(shown));
        const error: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          actual.point,
          target,
        );
        return (
          AutoMovieEngineVector3.length(error) <=
            AutoMovieEngineFilmTolerance.SITE &&
          AutoMovieEngineVector3.dot(error, screen.inward) <=
            AutoMovieEngineFilmTolerance.RIGID &&
          AutoMovieEngineVector3.dot(actual.normal, screen.inward) >=
            SWIPE_FACING
        );
      },
    );
    if (!seated) continue;
    if (approach !== undefined && withdrawn !== undefined) {
      const inbound: ReturnType<typeof crossedGlass> = crossedGlass(lay, from, start);
      if (!inbound.success) return inbound;
      const outbound: ReturnType<typeof crossedGlass> = crossedGlass(lay, end, to);
      if (!outbound.success) return outbound;
      const entering: ISwipeCrossing | undefined = inbound.value;
      const leaving: ISwipeCrossing | undefined = outbound.value;
      if (entering === undefined && leaving === undefined) return withContactWarnings({ ...prepared, value: { arm, fingers } }, { warnings });
      if (
        (entering !== undefined && entering.lift === undefined) ||
        (leaving !== undefined && leaving.lift === undefined)
      ) {
        recordCrossing(entering ?? leaving);
        continue;
      }
      // Move the wrist chord away from the rotating pad's measured intrusion.
      // Its turn, swivel and zero stop velocities stay as fitted at the keys.
      const position: IAutoMovieMotionHumanPreparedCurve = arm.position;
      const coefficients: number[] = [...position.coefficients];
      liftTravel(from, entering?.lift);
      liftTravel(end, leaving?.lift);
      arm = { ...arm, position: { ...position, coefficients } };
      const clear: ReturnType<typeof prepareLayPreparedLimb> =
        prepareLayPreparedLimb(body, arm);
      const inward: ReturnType<typeof crossedGlass> = crossedGlass(clear, from, start);
      if (!inward.success) return inward;
      const outward: ReturnType<typeof crossedGlass> =
        inward.value === undefined ? crossedGlass(clear, end, to) : inward;
      if (!outward.success) return outward;
      const remaining: ISwipeCrossing | undefined = outward.value;
      if (remaining !== undefined) {
        recordCrossing(remaining);
        continue;
      }

      function liftTravel(begin: number, lift: number | undefined): void {
        if (lift === undefined) return;
        const segment: number = position.times.indexOf(begin);
        const span: number = position.times[segment + 1]! - position.times[segment]!;
        const width: number = position.degree + 1;
        const inverse: number = 1 / span;
        // Equal offsets on the two central quintic Bezier control points
        // give 16 u^2 (1 - u)^2 after normalizing the midpoint to one.
        const terms: readonly number[] = [
          16 * inverse ** 2,
          -32 * inverse ** 3,
          16 * inverse ** 4,
        ];
        const { x, y, z }: IAutoMovieVector3 = screen.inward;
        [x, y, z].forEach((axis: number, component: number): void => {
          const first: number = (segment * 3 + component) * width + 2;
          terms.forEach((term: number, power: number): void => {
            coefficients[first + power]! -= axis * lift * term;
          });
        });
      }
    }
    return withContactWarnings({ ...prepared, value: { arm, fingers } }, { warnings });
  }
  if (travelled !== undefined) return glassSide(travelled);
  return withContactWarnings(refuseHumanMotion({
    performer: context.subject,
    kind: "reach",
    axis: "screen",
    value: `${props.screen.entity}.${props.screen.site}`,
    reason: fitted
      ? "no tested wrist turn keeps the displayed index pad seated and facing the glass"
      : (rejected?.errors[0]?.reason ?? "the arm cannot reach both swipe endpoints"),
    ...(!fitted && rejected?.errors[0] !== undefined ? { source: rejected.errors[0] } : {}),
    fix: "reposition the performer or the glass so one hand turn fits the stroke",
  }, context.offset + start, screen.first), { warnings });

  function recordCrossing(crossing: ISwipeCrossing | undefined): void {
    if (crossing !== undefined && crossing.depth < (travelled?.depth ?? Infinity))
      travelled = crossing;
  }

  function crossedGlass(
    lay: ReturnType<typeof prepareLayPreparedLimb>,
    begin: number,
    finish: number,
  ): IAutoMovieResult<ISwipeCrossing | undefined, IAutoMovieMotionError, null> {
    // Use the existing 2 ms path resolution for a moving base. A held base
    // follows the same stop curve in normalized time at any phase duration.
    const moving = context.beneath?.length;
    const steps: number = moving
      ? Math.max(32, Math.ceil((finish - begin) / HUMAN_PATH_FINEST))
      : 32;
    let crossing: ISwipeCrossing | undefined;
    for (let i = 0; i <= steps; ++i) {
      const u: number = i / steps;
      const time: number =
        i === steps ? finish : begin + (finish - begin) * u;
      const observed: ReturnType<typeof observe> = observe(time);
      if (!observed.success) return observed;
      const placed: IAutoMovieMotionHumanPosture = lay(time, [], observed.value);
      for (const write of writeFingers) write(time, placed.joints);
      const depth: number = glassDepth(readPad(assemble(placed).pose));
      if (depth <= AutoMovieEngineFilmTolerance.RIGID) continue;
      if (i === 0 || i === steps) return { success: true, value: { time, depth } };
      const lift: number =
        (depth + AutoMovieEngineFilmTolerance.SITE) / (16 * (u * (1 - u)) ** 2);
      if (lift > (crossing?.lift ?? 0)) crossing = { time, depth, lift };
    }
    return { success: true, value: crossing };
  }

  function glassDepth(bones: IAutoMovieResolvedBones): number {
    return Math.max(
      depth(bones[wrist]!.worldPosition),
      depth(pad.read(bones).point),
    );

    function depth(point: IAutoMovieVector3): number {
      return AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(point, screen.first),
        screen.inward,
      );
    }
  }

  function glassSide({ time, depth }: ISwipeCrossing): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return withContactWarnings(refuseHumanMotion({
      performer: context.subject,
      kind: "reach",
      axis: "travel",
      value: time,
      reason: `the displayed hand crosses ${(1000 * depth).toFixed(1)} mm behind the glass at ${time.toFixed(3)} s`,
      fix: "start and finish with the hand farther from the outward face of the glass",
    }, context.offset + time), { warnings });
  }
}
