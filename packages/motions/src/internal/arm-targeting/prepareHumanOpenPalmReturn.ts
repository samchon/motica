import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareClearedHumanArm } from "../arm-clearance/HumanArmClearance";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import {
  prepareAssembleHumanPosture,
} from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { HumanHandShape } from "../hand-kinematics/presets/HumanHandShape";
import { frameBones as humanHandFrameBones } from "../hand-placement/human-hand/frameBones";
import { preparePoint as humanHandPreparePoint } from "../hand-placement/human-hand/preparePoint";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { prepareHumanReachTrajectoryArmResult } from "../reach-placement/prepareHumanReachTrajectoryArmResult";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { observeHumanReach } from "../reach-placement/observeHumanReach";

/**
 * Fit the open palm once and carry the arm and its fingers on one out-and-back path.
 *
 * The transport uses the displayed entry's angles, including the fingers. The
 * opposite arm stays posed throughout. Clearance keys reuse the shoulder and
 * elbow corrections of HumanArmClearance with the digits at each key's aperture.
 * The return retraces the same keys, so it never carries a flat hand back against
 * the thigh as the arm arrives at its original position.
 *
 * A clasp closes the digits over the first quarter of the first pump cycle
 * (a quarter of the hold without a pump) and opens them over the last. A pump
 * fits the arm again with the palm raised and lowered by its amplitude, and
 * keys the arm between those fits on the sin-squared enveloped sine of
 * `count` cycles over the hold, so it starts and stops at rest.
 */
export function prepareHumanOpenPalmReturn<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  { side, phases, time, holdEnd, frame, clasp }: IAutoMovieMotionHumanReach.IOpenPalmReturn<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { body }: IAutoMovieMotionHumanActionContext = context;
  const ready: number = phases.time(time);
  const relax: number = phases.time(holdEnd);
  const end: number = phases.end;
  if (ready <= 0)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: time,
      value: ready,
      reason: "the open palm has no time to reach its goal",
      fix: "give the offer a positive approach duration",
    }], ready);
  if (relax < ready || end <= relax)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: holdEnd,
      value: relax,
      reason: "the open palm needs an ordered hold and a positive return duration",
      fix: "put hold end at or after arrival and before the action ends",
    }], relax);
  const pump: IAutoMovieMotionHumanReach.IOpenPalmPump | undefined = clasp?.pump;
  if (clasp !== undefined && relax <= ready)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: holdEnd,
      value: relax,
      reason: "a clasp closes and opens the hand over a hold, and the hold has no length",
      fix: "put hold end after arrival",
    }], relax);
  if (pump !== undefined) {
    const count: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("clasp.pump.count", pump.count, {
      kind: "range", minimum: 1, maximum: null, unit: "",
    });
    if (!count.success) return humanValidationFailure(context, count.errors, ready);
    if (!Number.isInteger(pump.count))
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "clasp.pump.count",
        value: pump.count,
        reason: "a pump is a whole number of cycles",
        fix: "give a whole count of at least 1",
      }], ready);
    const amplitude: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("clasp.pump.amplitude", pump.amplitude, {
      kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
    });
    if (!amplitude.success) return humanValidationFailure(context, amplitude.errors, ready);
  }

  const observed: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation(context)(0);
  if (!observed.success) return observed;
  const entry: IAutoMovieMotionHumanPosture = observed.value;
  const angles: ReturnType<typeof AutoMovieMotionHumanReach.prepareAngles> =
    AutoMovieMotionHumanReach.prepareAngles(side);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const flat: IAutoMovieMotionHumanPosture = {
    ...entry,
    joints: { ...entry.joints, ...HumanHandShape(side, "flat") },
  };
  const fit: ReturnType<typeof prepareFitHumanLimb> = prepareFitHumanLimb(
    body,
    `${side}Arm`,
  );
  const bones: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    humanHandFrameBones(body, side, "palm"),
  );
  const palm: ReturnType<typeof humanHandPreparePoint> =
    humanHandPreparePoint(body, side, "palm", "flat");
  const flattened: IAutoMoviePose = assemble(flat).pose;
  /** The arm's angles with the open palm on a target, refused beyond reach. */
  function fitAt(target: IAutoMovieRigidTransform, axis: string): IAutoMovieResult<Joints, IAutoMovieMotionError, null> {
    const planned: ReturnType<typeof prepareHumanReachTrajectoryArmResult> = prepareHumanReachTrajectoryArmResult(context, {
      side,
      shape: "flat",
      goal: {
        effector: { type: "hand", side, surface: "palm" },
        target: { type: "world", transform: target },
        align: "frame",
        track: "frozen",
      },
      opening: ready,
      contact: ready,
      back: 0,
      uses: [],
      variations: [],
    });
    if (!planned.success) return planned;
    const targetGoal: ReturnType<typeof observeHumanReach<IAutoMovieHumanLimbGoal>> = observeHumanReach(planned.value, flat, ready);
    if (!targetGoal.success) return withContactWarnings(targetGoal, planned);
    const goal: IAutoMovieHumanLimbGoal = targetGoal.value;
    context.work?.({
      kind: "fit",
      operation: "fitHumanLimb",
      command: "AutoMovieMotionHumanReach.openPalmReturn",
    });
    const fitted: ReturnType<typeof fit> = fit(
      flattened,
      { ...goal, reach: "exact" },
      [side === "left" ? "right" : "left"],
      undefined, undefined, context.offset + ready,
    );
    if (!fitted.success) return withContactWarnings(fitted, planned, targetGoal);
    const pose: IAutoMoviePose = fitted.value.pose;
    const gap: number = AutoMovieEngineVector3.distance(
      palm(bones(pose)),
      target.position,
    );
    if (gap > AutoMovieEngineFilmTolerance.SITE)
      return withContactWarnings(humanValidationFailure(context, [{
        kind: "reach",
        axis,
        value: gap,
        feasible: { kind: "range", minimum: 0, maximum: AutoMovieEngineFilmTolerance.SITE, unit: "m" },
        reason: `${context.subject}'s ${side} palm misses the offer at ${ready} s by ${gap} m`,
        fix: "put the target within reach of the open palm",
      }], ready, target.position), planned, targetGoal, fitted);
    return withContactWarnings({ ...fitted, value: armJoints(side, angles(pose)) }, planned, targetGoal);
  }

  const from: Joints = armJoints(side, angles(context.entry.pose));
  const arrival: ReturnType<typeof fitAt> = withContactWarnings(fitAt(frame, "palm"), observed);
  if (!arrival.success) return arrival;
  const atPalm: Joints = arrival.value;
  const blend: ReturnType<typeof AutoMovieMotionHumanHand.prepareBlend> =
    AutoMovieMotionHumanHand.prepareBlend(from, atPalm);
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const clear: ReturnType<ReturnType<typeof prepareClearedHumanArm>> =
    prepareClearedHumanArm(body, side)(0);
  const transit: readonly IOfferKey[] = [0.25, 0.5, 0.75].map(
    (ratio: number): IOfferKey => {
      const pose: IAutoMoviePose = assemble({
        ...entry,
        joints: { ...entry.joints, ...blend(share(ratio)) },
      }).pose;
      const arm: IAutoMovieMotionHumanArmAngles.IAngles = angles(pose);
      return {
        time: ratio * ready,
        type: "pass",
        joints: armJoints(side, { ...arm, ...clear(pose, arm) }),
      };
    },
  );
  const approach: readonly IOfferKey[] = [
    { time: 0, type: "stop", joints: from },
    ...transit,
    { time: ready, type: "stop", joints: atPalm },
  ];
  const hold: ReturnType<typeof prepareClaspKeys> = clasp === undefined
    ? { success: true, value: relax > ready ? [{ time: relax, type: "stop", joints: atPalm }] : [] }
    : prepareClaspKeys(clasp, ready, relax, atPalm, fitLifted);
  const warnings: readonly IAutoMovieMotionError[] = [...(arrival.warnings ?? []), ...(hold.warnings ?? [])];
  const notes: Pick<typeof arrival, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!hold.success) return { ...hold, value: part(approach, ready), ...notes };
  const keys: readonly IOfferKey[] = [
    ...approach,
    ...hold.value,
    ...[...transit].reverse().map(
      (key: IOfferKey): IOfferKey => ({
        ...key,
        time: end === relax + ready
          ? end - key.time
          : end - (key.time / ready) * (end - relax),
      }),
    ),
    { time: end, type: "stop", joints: from },
  ];
  return { success: true, value: part(keys, end), ...notes };

  function fitLifted(lift: number): ReturnType<typeof fitAt> {
    const plane: ReturnType<typeof fitAt> = fitAt({
      ...frame,
      position: { ...frame.position, y: frame.position.y + lift },
    }, "clasp.pump.amplitude");
    if (plane.success) return plane;
    return { ...plane, errors: plane.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError =>
      error.kind !== "reach" ? error : {
        ...error,
        axis: "clasp.pump.amplitude",
        path: "clasp.pump.amplitude",
        value: Math.abs(lift),
        reason: `the palm ${lift > 0 ? "raised" : "lowered"} by the amplitude is beyond reach: ${error.reason}`,
        expected: "give a smaller pump amplitude",
        fix: "give a smaller pump amplitude",
        feasible: null,
        source: error,
      }) };
  }

  function part(keys: readonly IOfferKey[], until: number): IAutoMovieMotionHumanPreparedPart {
    return prepareHumanPart({
    tracks: (Object.keys(atPalm) as AutoMovieHumanoidBone[]).map(
      (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint =>
        prepareHumanJointTrack({
          start: 0,
          end: until,
          bone,
          blend: "replace",
          angles: keys.map(
            ({ time, type, joints }: IOfferKey): AutoMovieEngineMotionKeyCurve.IVectorKey => {
              const [x, y, z] = joints[bone] ?? [0, 0, 0];
              return { type, time, value: { x, y, z } };
            },
          ),
        }),
    ),
    });
  }
}

/** Pump keys per cycle: the peaks, the crossings and the points between. */
const PUMP_KEYS: number = 8;

/**
 * The hold's keys of a clasped hand: the digits close, the arm pumps between
 * its fits above and below the target, and the digits open by `relax`.
 */
function prepareClaspKeys(
  clasp: IAutoMovieMotionHumanReach.IOpenPalmClasp,
  ready: number,
  relax: number,
  atPalm: Joints,
  fitLifted: (lift: number) => IAutoMovieResult<Joints, IAutoMovieMotionError, null>,
): IAutoMovieResult<readonly IOfferKey[], IAutoMovieMotionError, null> {
  const hold: number = relax - ready;
  const pump: IAutoMovieMotionHumanReach.IOpenPalmPump | undefined = clasp.pump;
  const closing: number = pump === undefined ? hold / 4 : hold / pump.count / 4;
  function closed(joints: Joints): Joints {
    return { ...joints, ...clasp.fingers };
  }
  if (pump === undefined)
    return { success: true, value: [
      { time: ready + closing, type: "stop", joints: closed(atPalm) },
      { time: relax - closing, type: "stop", joints: closed(atPalm) },
      { time: relax, type: "stop", joints: atPalm },
    ] };
  const raised: ReturnType<typeof fitLifted> = fitLifted(pump.amplitude);
  const lowered: ReturnType<typeof fitLifted> = fitLifted(-pump.amplitude);
  const warnings: readonly IAutoMovieMotionError[] = [...(raised.warnings ?? []), ...(lowered.warnings ?? [])];
  const notes: Pick<ReturnType<typeof fitLifted>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!raised.success || !lowered.success)
    return { success: false, value: null, errors: [
      ...(raised.success ? [] : raised.errors), ...(lowered.success ? [] : lowered.errors),
    ], ...notes };
  const up: ReturnType<typeof AutoMovieMotionHumanHand.prepareBlend> =
    AutoMovieMotionHumanHand.prepareBlend(atPalm, raised.value);
  const down: ReturnType<typeof AutoMovieMotionHumanHand.prepareBlend> =
    AutoMovieMotionHumanHand.prepareBlend(atPalm, lowered.value);
  const steps: number = pump.count * PUMP_KEYS;
  const keys: IOfferKey[] = [];
  for (let k = 1; k < steps; ++k) {
    const ratio: number = k / steps;
    const lift: number =
      Math.sin((2 * Math.PI * k) / PUMP_KEYS) * Math.sin(Math.PI * ratio) ** 2;
    const t: number = ready + ratio * hold;
    // The digits close over the first quarter cycle and open over the last.
    const digits: boolean = t >= ready + closing && t <= relax - closing;
    const arm: Joints = lift >= 0 ? up(lift) : down(-lift);
    keys.push({ time: t, type: "pass", joints: digits ? closed(arm) : arm });
  }
  keys.push({ time: relax, type: "stop", joints: atPalm });
  return { success: true, value: keys, ...notes };
}

type Joints = IAutoMovieMotionHumanPosture["joints"];

/** The offering side's shoulder, elbow, wrist and digits. */
function armJoints(
  side: AutoMovieHumanSide,
  arm: IAutoMovieMotionHumanArmAngles.IAngles,
): Joints {
  return {
    [`${side}UpperArm`]: arm.upper,
    [`${side}LowerArm`]: arm.lower,
    [`${side}Hand`]: arm.hand,
    ...arm.fingers,
  };
}

interface IOfferKey {
  time: number;
  type: "stop" | "pass";
  joints: Joints;
}
