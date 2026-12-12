import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieSuperposeMinimumJerk,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { HUMAN_PATH_FINEST } from "../action-preparation/HUMAN_PATH_FINEST";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import type { HumanReachTrajectoryRead } from "../reach-placement/HumanReachTrajectoryRead";
import { prepareCheckHumanReach } from "../reach-placement/prepareCheckHumanReach";
import { prepareHumanReachTrajectoryArmResult } from "../reach-placement/prepareHumanReachTrajectoryArmResult";
import { prepareHumanReachTrajectoryLeg } from "../reach-placement/prepareHumanReachTrajectoryLeg";
import { readHumanReachMiddleBone as middleBone } from "../reach-placement/readHumanReachMiddleBone";
import { ZERO } from "../reference-frames/ZERO";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { prepareHumanStrikeCorrection } from "../striking-target/prepareHumanStrikeCorrection";
import { CHANNELS } from "./CHANNELS";
import type { IStrikeProfile } from "./IStrikeProfile";
import type { IStrikePosition } from "./IStrikePosition";
import type { ITrajectory } from "./ITrajectory";
import type { ITrajectoryKey } from "./ITrajectoryKey";
import { keyedLimb } from "./keyedLimb";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { landed } from "./landed";
import { peaked } from "./peaked";
import { prepareStaged } from "./prepareStaged";
import { prepareStrikeChamber } from "./prepareStrikeChamber";
import { prepareStrikePosition } from "./prepareStrikePosition";
import { prepareStrikeSpeed } from "./prepareStrikeSpeed";

/**
 * A strike: a goal met at a speed along `through` (a boundary velocity at
 * contact, Putnam 1993), followed through past the contact, the contact event
 * at the decisive instant.
 */
export function reachStrike<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanReach.IStrike<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const time: number = props.phases.time(props.time);
  const end: number = props.phases.time(props.end);
  if (time <= start || end <= time)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "start",
      value: `${props.start} ${props.time} ${props.end}`,
      reason: `a strike needs its start, contact and return in that order (${start}, ${time}, ${end} s)`,
      fix: "name instants with from before at and at before to",
    }, context.offset + start);
  const units: readonly IAutoMovieSuperposeMinimumJerk.IUnit[] =
    props.corrections ?? [];
  const invalid: IAutoMovieSuperposeMinimumJerk.IUnit | undefined = units.find(
    (unit, i): boolean =>
      unit.start < start || unit.end !== time || unit.start >= time ||
      (i > 0 && unit.start <= units[i - 1]!.start),
  );
  if (invalid !== undefined)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "corrections",
      value: `${invalid.start} to ${invalid.end}`,
      reason: `a correction starts in ascending order between ${start} s and the contact at ${time} s, where it ends`,
      fix: "order the correction starts within the delivery and end them at the contact",
    }, context.offset + invalid.start);
  const driven: ReturnType<typeof prepareStrikeSpeed> = prepareStrikeSpeed(context, props, time);
  if (!driven.success) return driven;
  const speed: number = driven.value;
  const arm: boolean = props.limb === "leftArm" || props.limb === "rightArm";
  const left: boolean = props.side === "left";
  const uses: IAutoMovieMotionHumanDefault.IUse[] = [];
  const variations: IAutoMovieMotionHumanVariation.IUse[] = [];
  const prepare: typeof prepareHumanReachTrajectoryArmResult | typeof prepareHumanReachTrajectoryLeg =
    arm ? prepareHumanReachTrajectoryArmResult : prepareHumanReachTrajectoryLeg;
  const goal: ReturnType<typeof prepare> = prepare(context, {
    side: props.side,
    goal: props.goal,
    shape: "relaxed",
    opening: time,
    contact: time,
    back: 0,
    uses,
    variations,
    // With no bend named, the middle joint bends toward where the posture
    // so far holds it: the bend the limb has at `start`.
    bend: props.bend ?? {
      type: "pole",
      target: {
        type: "link",
        link: middleBone(arm, left),
      },
    },
  });
  if (!goal.success) return withContactWarnings(goal, driven);
  const read: HumanReachTrajectoryRead = goal.value;
  const measure: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasureFrame>> =
    AutoMovieMotionHumanReach.prepareMeasureFrame(context, {
      limb: props.limb,
      side: props.side,
      target: props.goal.target,
      effector: props.goal.effector,
    })(time);
  if (!measure.success) return withContactWarnings(measure, driven, goal);
  const frame: IAutoMovieRigidTransform = measure.value.frame;
  const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineQuaternion.rotateVector(frame.rotation, props.through),
  );
  const travel: number = measure.value.measured.travel;
  // The limb's three channels recruited proximal to distal as the
  // performer's skill recruits them (Putnam 1993): the effector's path, the
  // middle joint's swivel and the end's attitude, each with its own onset
  // and share of its excursion; the contact's instant and speed unchanged.
  const coordination: ReturnType<typeof AutoMovieMotionHumanVariation.coordination> =
    AutoMovieMotionHumanVariation.coordination(context, {
      segments: CHANNELS,
      duration: time - start,
    });
  if (!coordination.success) return withContactWarnings(coordination, driven, goal, measure);
  const coordinated: IAutoMovieMotionHumanVariation.ICoordinated = coordination.value;
  variations.push(...coordinated.uses);
  const preparation: ReturnType<typeof prepare> | undefined =
    props.windup?.bend === undefined
      ? undefined
      : prepare(
          context,
          {
            side: props.side,
            goal: props.goal,
            shape: "relaxed",
            opening: time,
            contact: time,
            back: 0,
            uses,
            variations,
            bend: props.windup.bend,
          },
        );
  if (preparation !== undefined && !preparation.success) return withContactWarnings(preparation, driven, goal, measure, coordination);
  const windupRead: HumanReachTrajectoryRead | undefined = preparation?.value;
  const swivelled: (t: number) => number = prepareStaged(
    start + (coordinated.delays[1] ?? 0),
    time,
    coordinated.gains[1] ?? 1,
  );
  const turned: (t: number) => number = prepareStaged(
    start + (coordinated.delays[2] ?? 0),
    time,
    coordinated.gains[2] ?? 1,
  );
  const attitude: IAutoMovieQuaternion | undefined = props.windup?.rotation;
  const driving: ReturnType<typeof landed> =
    props.impact === undefined
      ? { success: true, value: peaked(
          speed,
          Math.min((time - start) / 2, travel / speed) *
            (coordinated.gains[0] ?? 1),
          props.follow,
        ) }
      : landed(speed, props.impact, props.follow, context, time);
  if (!driving.success) return withContactWarnings(driving, driven, goal, measure, coordination, preparation);
  const profile: IStrikeProfile = driving.value;
  const windup: number = time - profile.before;
  const through: number = time + profile.after;
  if (through >= end)
    return withContactWarnings(refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "follow",
      value: props.follow,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: (props.follow * (end - time)) / profile.after,
        unit: "m",
      },
      reason: `the follow-through of ${props.follow} m ends ${profile.after} s after the contact, past the return at ${end} s`,
      fix: "shorten the follow-through, or move the return later",
    }, context.offset + time), driven, goal, measure, coordination, preparation, driving);
  if (windup <= start)
    return withContactWarnings(refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "start",
      value: props.start,
      feasible: {
        kind: "range",
        minimum: -Infinity,
        maximum: windup,
        unit: "s",
      },
      reason: `the strike's run toward the contact starts ${profile.before} s before it, at ${windup} s, not after the strike opens at ${start} s`,
      fix: "open the strike earlier, or shorten the follow-through",
    }, context.offset + start), driven, goal, measure, coordination, preparation, driving);
  const correction: ReturnType<typeof prepareHumanStrikeCorrection> | undefined =
    units.length === 0
      ? undefined
      : prepareHumanStrikeCorrection(units, through, end);
  // The observed submovements' offset at a second, read wherever the fit
  // places a key, so the declared path stays continuous between keys.
  function adjustment(t: number): IAutoMovieVector3 | undefined {
    return correction?.at(t);
  }
  // The drive rides with the shoulder or hip underneath the limb. Bind the
  // authored chamber against that same carried frame at the wind-up second.
  const check: ReturnType<typeof prepareCheckHumanReach> =
    prepareCheckHumanReach(context.body, props.limb);
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const touching: ReturnType<typeof beneath> = beneath(time);
  if (!touching.success) return withContactWarnings(touching, driven, goal, measure, coordination, preparation, driving);
  const contactRoot: IAutoMovieVector3 = check(touching.value, ZERO).root;
  function ride(posture: IAutoMovieMotionHumanPosture, point: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineVector3.subtract(check(posture, point).root, contactRoot);
  }
  const aim: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> | undefined =
    props.windup?.target === undefined ? undefined :
      prepareHumanFrame(context, props.windup.target)().at(windup);
  if (aim?.success === false)
    return withContactWarnings(aim, driven, goal, measure, coordination, preparation, driving, touching);
  const winding: ReturnType<typeof beneath> | undefined = aim === undefined ? undefined : beneath(windup);
  if (winding?.success === false) return withContactWarnings(winding, driven, goal, measure, coordination, preparation, driving, touching, aim);
  const wound: IAutoMovieResult<ReturnType<typeof prepareChamber>, IAutoMovieMotionError, null> = readHumanValidation(context, prepareChamber, windup);
  if (!wound.success) return withContactWarnings(wound, driven, goal, measure, coordination, preparation, driving, touching, aim, winding);
  const chamber: ((t: number) => IAutoMovieVector3) | undefined = wound.value;
  function prepareChamber(): ((t: number) => IAutoMovieVector3) | undefined {
    if (aim?.success !== true || winding?.success !== true) return undefined;
    const mark: IAutoMovieVector3 = aim.value.position;
    const posture: IAutoMovieMotionHumanPosture = winding.value;
    const goal: IAutoMovieHumanLimbGoal = read(posture, windup);
    const localOrigin: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      surfaceOf(goal),
      ride(posture, goal.point),
    );
    const settled: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      mark,
      AutoMovieEngineVector3.add(localOrigin, adjustment(windup) ?? ZERO),
    );
    const prior: IAutoMovieVector3 =
      AutoMovieEngineVector3.scale(direction, profile.along(windup - time));
    if (AutoMovieEngineVector3.distance(prior, settled) === 0) return undefined;
    return prepareStrikeChamber(settled, direction, speed, profile.acceleration, windup, time);
  }
  // The drive laid at a second, in the world: the contact's place moved back
  // along the drive, its bend and attitude staged by their channels.
  function laid(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieHumanLimbGoal {
    const goal: IAutoMovieHumanLimbGoal = read(posture, t);
    const drive: IAutoMovieVector3 = chamber !== undefined && t <= time
      ? chamber(t)
      : AutoMovieEngineVector3.scale(direction, profile.along(t - time));
    const offset: IAutoMovieVector3 | undefined = adjustment(t);
    const shift: IAutoMovieVector3 =
      offset === undefined ? drive : AutoMovieEngineVector3.add(drive, offset);
    // The middle joint swivels from its wind-up bend toward the
    // contact's by its channel's share, a hint the fit bends toward.
    const bend: IAutoMovieVector3 =
      windupRead === undefined
        ? goal.bend
        : AutoMovieEngineVector3.prepareLerp(
            windupRead(posture, t).bend,
            goal.bend,
          )(swivelled(t));
    // The end turns from its wind-up attitude toward the contact's by its
    // channel's share, the effector point kept on the path, so the
    // contact's place and speed hold.
    const rotation: IAutoMovieQuaternion | undefined =
      attitude === undefined || goal.rotation === undefined
        ? goal.rotation
        : AutoMovieEngineQuaternion.prepareSlerp(
            attitude,
            goal.rotation,
          )(turned(t));
    const contact: IAutoMovieVector3 = goal.contact ?? ZERO;
    const surface: IAutoMovieVector3 = surfaceOf(goal);
    const wrist: IAutoMovieVector3 =
      rotation === undefined
        ? goal.point
        : AutoMovieEngineVector3.subtract(
            surface,
            AutoMovieEngineQuaternion.rotateVector(rotation, contact),
          );
    const { elbow: _rule, ...hinted } = goal;
    return {
      ...(windupRead === undefined ? goal : hinted),
      point: AutoMovieEngineVector3.add(wrist, shift),
      bend: AutoMovieEngineVector3.add(bend, shift),
      ...(rotation === undefined ? {} : { rotation }),
    };
  }
  // The limb's root (shoulder or hip) rides the body beneath: a step, a
  // trunk turn or a pivot laid under the strike carries it. The drive rides
  // with it from the contact's root, so the contact holds and a wind-up
  // before a step stays with the limb instead of reaching back for it.
  const trajectory: ITrajectory = {
    read: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
    ): IAutoMovieHumanLimbGoal => {
      const goal: IAutoMovieHumanLimbGoal = laid(posture, t);
      const shift: IAutoMovieVector3 = ride(posture, goal.point);
      return {
        ...goal,
        point: AutoMovieEngineVector3.add(goal.point, shift),
        bend: AutoMovieEngineVector3.add(goal.bend, shift),
      };
    },
    // The path's onset in the chain, within the first half of its way to
    // the wind-up so it still leaves rest before it.
    start: Math.min(
      start + Math.min(coordinated.delays[0] ?? 0, (windup - start) / 2),
      units[0]?.start ?? Infinity,
    ),
    ready: windup,
    relax: through,
    end,
    // The drive's last stretch is keyed at the finest step a recording
    // resolves, so the displayed effector meets the contact at the drive's
    // rate and along its line rather than at a joint interpolation's.
    keys: [
      { time: windup, type: "stop" },
      ...[2, 1]
        .map((steps: number): number => time - steps * HUMAN_PATH_FINEST)
        .filter((t: number): boolean => t > windup)
        .map((t: number): ITrajectoryKey => ({ time: t, type: "pass" })),
      { time, type: "pass" },
      { time: through, type: "stop" },
    ],
  };
  const position: IStrikePosition = { windup, time, through, direction, profile,
    ...(chamber === undefined ? {} : { chamber }),
  };
  const fitted: ReturnType<typeof keyedLimb> = keyedLimb(context, {
    limb: props.limb,
    side: props.side,
    trajectory,
    end: props.phases.end,
    command: "AutoMovieMotionHumanReach.strike",
    position: (
      keys: readonly IHumanLimbKey[],
    ): IAutoMovieMotionHumanPreparedCurve => {
      if (correction === undefined)
        return prepareStrikePosition(keys, position);
      const committed: readonly IHumanLimbKey[] = keys.map((key: IHumanLimbKey): IHumanLimbKey => {
        const offset: IAutoMovieVector3 | undefined = adjustment(key.time);
        return offset === undefined ? key : {
          ...key,
          goal: { ...key.goal, point: AutoMovieEngineVector3.subtract(key.goal.point, offset) },
        };
      });
      return correction.add(prepareStrikePosition(committed, position));
    },
  });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(driven.warnings ?? []), ...(goal.warnings ?? []), ...(measure.warnings ?? []),
    ...(coordination.warnings ?? []), ...(preparation?.warnings ?? []), ...(driving.warnings ?? []),
    ...(touching.warnings ?? []), ...(aim?.warnings ?? []), ...(winding?.warnings ?? []), ...(wound.warnings ?? []), ...(fitted.warnings ?? []),
  ];
  const notes: Pick<typeof fitted, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!fitted.success) return { ...fitted, ...notes };
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [fitted.value.track],
    events: [{ name: "contact", time }],
    defaults: uses,
    variations,
  });
  return { success: true, value, ...notes };

  function surfaceOf(goal: IAutoMovieHumanLimbGoal): IAutoMovieVector3 {
    return goal.rotation === undefined || goal.contact === undefined
      ? goal.point
      : AutoMovieEngineVector3.add(
        goal.point,
        AutoMovieEngineQuaternion.rotateVector(goal.rotation, goal.contact),
      );
  }
}
