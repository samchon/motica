import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRepeat,
  IAutoMovieMotionHumanVariation,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { prepareHumanPathDeviation } from "../action-preparation/prepareHumanPathDeviation";
import type { IHumanPathKey } from "../prepared-tracks/IHumanPathKey";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { HumanFittedKeyProbe } from "../prepared-tracks/HumanFittedKeyProbe";
import { placeHumanFittedKeys } from "../prepared-tracks/placeHumanFittedKeys";
import { observeStrokeGoal } from "./observeStrokeGoal";
import { prepareHumanReachTrajectoryArmResult } from "../reach-placement/prepareHumanReachTrajectoryArmResult";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IHumanStrokeStroked } from "./IHumanStrokeStroked";
import { humanStrokeArm } from "./humanStrokeArm";
import { humanStrokeSide } from "./humanStrokeSide";
import { prepareHeld } from "./prepareHeld";

/** Prepare the repeated arm path, preserving its underlying hold and event times. */
export function prepareHumanRepeatedArm<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanRepeat.IOf<Instant>,
  start: number,
  end: number,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart | null
> {
  const admitted: ReturnType<typeof humanStrokeSide> = humanStrokeSide(context, props.stroke, props.effector, start);
  if (!admitted.success) return admitted;
  const side: AutoMovieHumanSide = admitted.value;
  const limb: AutoMovieHumanLimb = side === "left" ? "leftArm" : "rightArm";
  const held: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieHumanLimbGoal = prepareHeld(context, side);
  const uses: IAutoMovieMotionHumanDefault.IUse[] = [];
  // The draws a goal's reaching reads (a partner's reaction time).
  const reactions: IAutoMovieMotionHumanVariation.IUse[] = [];
  const prepared: ReturnType<typeof humanStrokeArm> = humanStrokeArm(context, {
    stroke: props.stroke,
    ...(props.effector === undefined ? {} : { effector: props.effector }),
    count: props.count,
    start,
    end,
    ...(props.envelope === undefined ? {} : { envelope: props.envelope }),
    ...(props.events === undefined ? {} : { events: props.events }),
    base: held,
    reader: (goal: IAutoMovieMotionHumanEffectorGoal): ReturnType<typeof prepareHumanReachTrajectoryArmResult> =>
      prepareHumanReachTrajectoryArmResult(context, {
        side,
        goal,
        shape: "relaxed",
        opening: start,
        contact: start,
        back: 0,
        uses,
        variations: reactions,
      }),
  });
  if (!prepared.success) return prepared;
  const stroked: IHumanStrokeStroked = prepared.value;
  const under: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const rotation: IAutoMovieQuaternion = held(context.entry.posture).rotation!;
  interface Sample {
    posture: IAutoMovieMotionHumanPosture;
    goal: IAutoMovieHumanLimbGoal;
    frame: IAutoMovieRigidTransform;
  }
  const stopped: ReadonlySet<number> = new Set(stroked.stops);
  function observe(time: number): IAutoMovieResult<Sample, IAutoMovieMotionError, null> {
    const observed: ReturnType<typeof under> = under(time);
    if (!observed.success) return observed;
    const placed: ReturnType<typeof observeStrokeGoal> =
      observeStrokeGoal(stroked.hold.read, observed.value, time);
    if (!placed.success) return withContactWarnings(placed, observed);
    const goal: IAutoMovieHumanLimbGoal = placed.value;
    const value: Sample = {
      posture: observed.value,
      goal,
      frame: { position: goal.point, rotation: goal.rotation ?? rotation },
    };
    return withContactWarnings({ ...placed, value }, observed);
  }
  const keyed: ReturnType<typeof placeHumanFittedKeys<Sample>> = placeHumanFittedKeys({
    type: "checked",
    times: stroked.stops,
    fitResult: observe,
    error(keys: readonly Sample[], times: readonly number[]): HumanFittedKeyProbe {
      const probe: ReturnType<typeof prepareHumanPathDeviation> = prepareHumanPathDeviation(
        keys.map(({ frame }: Sample, index: number): IHumanPathKey => ({
          time: times[index]!,
          type: index === 0 || index === times.length - 1 || stopped.has(times[index]!) ? "stop" : "pass",
          point: frame.position,
          rotation: frame.rotation,
        })),
      );
      return (time: number): ReturnType<HumanFittedKeyProbe> => {
        const read: ReturnType<typeof observe> = observe(time);
        if (!read.success) return read;
        const error: number = probe(time, read.value.frame);
        return read.warnings === undefined ? error : { ...read, value: error };
      };
    },
  });
  if (keyed.value === null)
    return withContactWarnings({ ...keyed, value: null }, prepared);
  const { times, keys }: NonNullable<typeof keyed.value> = keyed.value;
  const admittedEnd: number = keyed.success ? end : times.at(-1)!;
  const resolve: (posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose =
    AutoMovieMotionHumanPose.prepareResolve(context);
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
        start,
        end: admittedEnd,
        body: context.body,
        limb,
        command: "AutoMovieMotionHumanRepeat.of",
        ...(context.work === undefined ? {} : { work: context.work }),
        keys: times.map((time: number, index: number): IHumanLimbKey => {
          const { posture: beneath, goal }: Sample = keys[index]!;
          return {
            type: index === 0 || index === times.length - 1 || stopped.has(time) ? "stop" : "pass",
            time,
            goal: {
              ...goal,
              rotation: (goal.rotation ?? held(beneath).rotation)!,
            },
            pose: resolve(beneath),
          };
        }),
  });
  const warnings: readonly IAutoMovieMotionError[] = [
    ...(prepared.warnings ?? []),
    ...(keyed.warnings ?? []),
    ...(track.warnings ?? []),
  ];
  const metadata: Pick<typeof track, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (!track.success)
    return {
      success: false,
      value: null,
      errors: [...(keyed.success ? [] : keyed.errors), ...track.errors],
      ...metadata,
    };
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track.value],
    events: keyed.success
      ? stroked.events
      : stroked.events.filter(({ time }: IHumanStrokeStroked["events"][number]): boolean => time <= admittedEnd),
    defaults: [...stroked.uses, ...uses],
    variations: [...stroked.variations, ...reactions],
  });
  return keyed.success
    ? { success: true, value, ...metadata }
    : { ...keyed, value, ...metadata };
}
