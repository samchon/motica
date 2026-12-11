import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { HUMAN_FOOT_ROTATION_PITCH } from "../foot-support/HUMAN_FOOT_ROTATION_PITCH";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import type { IBounceKey } from "./IBounceKey";
import type { IFootCommandFrame } from "./IFootCommandFrame";
import type { IRockerHeight } from "./IRockerHeight";
import { admitBounceRocker } from "./admitBounceRocker";
import { fitFootCommand } from "./fitFootCommand";
import { footCommandContact } from "./footCommandContact";
import { footLiftRefusal } from "./footLiftRefusal";
import { forward } from "./forward";
import { prepareBounceToe } from "./prepareBounceToe";
import { prepareFootBounceRepeat } from "./prepareFootBounceRepeat";
import { prepareFootCommandFrame } from "./prepareFootCommandFrame";
import { rockerHeight } from "./rockerHeight";

/**
 * Bounce a seated foot's heel about its planted ball.
 */
export function footBounce<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props:
    | IAutoMovieMotionHumanFoot.IBounce<Instant>
    | IAutoMovieMotionHumanFoot.IBounceByCount<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { body, entry }: IAutoMovieMotionHumanActionContext = context;
  const { phases, side } = props;
  const start: number = phases.time(props.start);
  const end: number = phases.time(props.end);
  const windowed: ReturnType<typeof forward> = forward(context, props.end, start, end);
  if (!windowed.success) return windowed;
  const foot: IAutoMovieMotionHumanEntryState.IFoot = entry.feet[side];
  if (entry.base.kind !== "seated" || !foot.planted)
    return humanValidationFailure(context, [{
      kind: "base",
      axis: "base",
      value: entry.base.kind,
      reason: "heel bouncing needs a seated entry with the bouncing foot planted",
      fix: "sit and plant the bouncing foot before the bounce",
    }], start, foot.ankle);
  const counted = "count" in props;
  const count: number | undefined = counted ? props.count : undefined;
  if (count !== undefined) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
      kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
    });
    if (!admitted.success) return admitted;
  }
  const period: number = counted ? (end - start) / props.count : 1 / props.rate;
  const beats: number = count ?? Math.floor((end - start) / period);
  if (period <= 0 || !Number.isInteger(beats) || beats < 1)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: counted ? "count" : "rate",
      value: counted ? props.count : props.rate,
      reason: "the window must hold at least one complete positive beat",
      fix: "give the window more time or choose a positive rate that fits",
    }], start, foot.ankle);
  const bound: ReturnType<typeof prepareFootCommandFrame> = prepareFootCommandFrame(
    context,
    side,
    "bounce",
    start,
  );
  if (!bound.success) return bound;
  const frame: IFootCommandFrame = bound.value;
  const opened: IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, null> =
    readHumanValidation(context, () => frame.at?.(0));
  if (!opened.success) return opened;
  const opening: IAutoMovieRigidTransform | undefined = opened.value;
  const toes = `${side}Toes` as const;
  const knee = `${side}LowerLeg` as const;
  const posed: IAutoMovieResolvedBones = preparePoseBones(body, [knee])(
    entry.pose,
  );
  const toeEntry: IAutoMoviePose["joints"][number] | undefined =
    entry.pose.joints.find((joint): boolean => joint.bone === toes);
  const toeFlexion: number = toeEntry?.flexion ?? 0;
  const ball: IAutoMovieVector3 = prepareHumanFootOffset(body, side, "ball")();
  const heel: IAutoMovieVector3 = prepareHumanFootOffset(body, side, "heel")();
  const ankle: IAutoMovieVector3 = opening === undefined
    ? foot.ankle
    : AutoMovieEngineRigidTransform.prepareLocalPoint(opening)(foot.ankle);
  const rotation: IAutoMovieQuaternion = opening === undefined
    ? foot.rotation
    : AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(opening.rotation),
        foot.rotation,
      );
  const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    ankle,
    AutoMovieEngineQuaternion.rotateVector(rotation, ball),
  );
  const joints: IAutoMovieMotionHumanLimits["joints"] =
    AutoMovieMotionHumanLimits.of(context).joints;
  const toeRange: IAutoMovieMotionHumanLimits.IRange | undefined = joints[toes]?.flexion;
  const ankleRange: IAutoMovieMotionHumanLimits.IRange | undefined =
    joints[`${side}Foot`]?.flexion;
  const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(heel, ball);
  const heelHeight: IRockerHeight = rockerHeight(rotation, offset);
  const limit: number = Math.max(
    0,
    Math.min(
      ankleRange === undefined ? 90 : ankleRange.maximum - ankleRange.minimum,
      (Math.atan2(heelHeight.sine, heelHeight.cosine) * 180) / Math.PI,
    ),
  );
  const maximum: number = heelHeight.at(limit) - heelHeight.cosine;
  if (!(counted
    ? props.angle > 0 && props.angle <= limit
    : props.lift > 0 && props.lift <= maximum))
    return refuseRocker(true);
  const peak: number = counted
    ? props.angle
    : heelHeight.angle(heelHeight.cosine + props.lift);
  const correction: ((angle: number, ankle: IAutoMovieVector3, rotation: IAutoMovieQuaternion) => number) | undefined =
    body.surfaces.sockets[side === "left" ? "toeLeft" : "toeRight"].bone === toes
      ? prepareBounceToe(body, side, toeFlexion, rotation, ankle)
      : undefined;
  const bend: IAutoMovieVector3 = posed[AutoMovieEngineBoneIndex[knee]]!.worldPosition;
  const localBend: IAutoMovieVector3 = opening === undefined
    ? bend
    : AutoMovieEngineRigidTransform.prepareLocalPoint(opening)(bend);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  // The angle step uses a circular-arc sagitta with half the rigid bound.
  // The fastest part of a minimum-jerk half runs at 15/8 of its mean rate.
  const radius: number = AutoMovieEngineVector3.length(ball);
  const step: number = (360 / Math.PI) * Math.acos(Math.max(
    -1,
    1 - AutoMovieEngineFilmTolerance.RIGID / (2 * radius),
  ));
  const segments: number = Math.max(1, Math.ceil((15 * peak) / (8 * step)));
  const rise: IBounceKey[] = [];
  for (let index: number = 0; index <= segments; ++index) {
    const u: number = index / segments;
    const angle: number = peak * share(u);
    const rotated: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.multiply(rotation, HUMAN_FOOT_ROTATION_PITCH(angle));
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      pivot,
      AutoMovieEngineQuaternion.rotateVector(rotated, ball),
    );
    const flexion: number =
      angle === 0 ? toeFlexion : (correction?.(angle, point, rotated) ?? toeFlexion);
    if (flexion > (toeRange?.maximum ?? Infinity) ||
          flexion < (toeRange?.minimum ?? -Infinity))
      return refuseRocker();
    rise.push({
      goal: {
        type: index === 0 || index === segments ? "stop" : "pass",
        time: (period * u) / 2,
        goal: { point, bend: localBend, rotation: rotated, reach: "exact" },
        pose: entry.pose,
        ...(opening === undefined ? {} : { frame: opening }),
      },
      flexion,
    });
  }
  const keys: IBounceKey[] = [
    ...rise,
    ...rise.slice(0, -1).reverse().map(
      ({ goal, flexion }: IBounceKey): IBounceKey => ({
        goal: { ...goal, time: period - goal.time },
        flexion,
      }),
    ),
  ];
  const fitted: ReturnType<typeof fitFootCommand> = fitFootCommand(
    context,
    side,
    "bounce",
    0,
    period,
    keys.map(({ goal }: IBounceKey): IHumanLimbKey => goal),
    frame.input,
    refuseRocker,
  );
  if (!fitted.success) return fitted;
  const leg: IAutoMovieMotionHumanPreparedLimb = fitted.value;
  const rocked: ReturnType<typeof admitBounceRocker> = admitBounceRocker(
    context,
    side,
    leg,
    rise,
    opening,
    ball,
    heel,
    refuseRocker,
  );
  if (!rocked.success) {
    const warnings: IAutoMovieMotionError[] = [...(fitted.warnings ?? []), ...(rocked.warnings ?? [])];
    return warnings.length === 0 ? rocked : { ...rocked, warnings };
  }
  const toe: IAutoMovieMotionHumanPreparedJoint | undefined = correction === undefined
    ? undefined
    : prepareHumanJointTrack({
        bone: toes,
        start: 0,
        end: period,
        blend: "replace",
        angles: keys.map(({ goal, flexion }: IBounceKey) => ({
          type: goal.type === "stop" ? "stop" : "pass",
          time: goal.time,
          value: {
            x: flexion,
            y: toeEntry?.abduction ?? 0,
            z: toeEntry?.twist ?? 0,
          },
        })),
      });
  const times: number[] = [start];
  for (let beat: number = 0; beat < beats; ++beat)
    for (let key: number = 1; key < keys.length; ++key)
      times.push(counted && beat === beats - 1 && key === keys.length - 1
        ? end
        : start + (key === keys.length - 1
            ? (beat + 1) * period
            : beat * period + keys[key]!.goal.time));
  const repeat = prepareFootBounceRepeat(times, beats);
  const window = { start, end };
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      {
        ...leg, ...window,
        position: repeat(leg.position),
        rotation: repeat(leg.rotation),
        swivel: repeat(leg.swivel),
        twist: repeat(leg.twist),
      },
      ...(toe === undefined ? [] : [{ ...toe, ...window, angles: repeat(toe.angles) }]),
    ],
    inputs: frame.input === undefined ? [] : [frame.input],
    contacts: [footCommandContact(side, frame.support, "plant", "ball", start, end, phases.end)],
    ...(counted ? { events: [
      { name: "heelPeak", time: start + period / 2 },
      { name: "heelDown", time: end },
    ] } : {}),
  });
  return { ...fitted, value };

  function refuseRocker(reportRange: boolean = false): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    if (!counted)
      return footLiftRefusal(context, start, side, props.lift, reportRange ? maximum : undefined);
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "angle",
      value: props.angle,
      ...(reportRange
        ? { feasible: { kind: "range", minimum: 0, maximum: limit, unit: "deg" } }
        : {}),
      reason: `the ${side} foot cannot rock ${props.angle.toFixed(3)} degrees on the planted ball`,
      fix: "ask for a smaller positive rocker angle with the foot planted flat",
    }], start, foot.ankle);
  }
}
