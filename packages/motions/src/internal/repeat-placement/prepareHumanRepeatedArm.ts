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
  IAutoMovieRigidTransform,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { prepareFrameHumanBone } from "../action-preparation/prepareFrameHumanBone";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { placeHumanPathSamples } from "../prepared-tracks/placeHumanPathSamples";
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
  const resolve: (posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose =
    AutoMovieMotionHumanPose.prepareResolve(context);
  const wrist: ReturnType<typeof prepareFrameHumanBone> =
    prepareFrameHumanBone(context.body, `${side}Hand`);
  interface ISample {
    pose(): IAutoMoviePose;
    goal: IAutoMovieHumanLimbGoal;
    frame: IAutoMovieRigidTransform;
  }
  const stopped: ReadonlySet<number> = new Set(stroked.stops);
  function observe(time: number): IAutoMovieResult<ISample, IAutoMovieMotionError, null> {
    const observed: ReturnType<typeof under> = under(time);
    if (!observed.success) return observed;
    const placed: ReturnType<typeof observeStrokeGoal> =
      observeStrokeGoal(stroked.hold.read, observed.value, time);
    if (!placed.success) return withContactWarnings(placed, observed);
    const goal: IAutoMovieHumanLimbGoal = placed.value;
    const posture: IAutoMovieMotionHumanPosture = observed.value;
    const rotation: IAutoMovieHumanLimbGoal["rotation"] =
      goal.rotation ?? posture.limbs[limb]?.rotation;
    // An unconstrained lower wrist still has a displayed rotation. Its pose
    // supplies both the probe frame and the seed if the probe becomes a key.
    const value: ISample = rotation === undefined
      ? displayed(resolve(posture), goal)
      : {
          pose: (): IAutoMoviePose => resolve(posture),
          goal,
          frame: { position: goal.point, rotation },
        };
    return withContactWarnings({ ...placed, value }, observed);
  }
  function displayed(pose: IAutoMoviePose, goal: IAutoMovieHumanLimbGoal): ISample {
    return {
      pose: (): IAutoMoviePose => pose,
      goal,
      frame: {
        position: goal.point,
        rotation: wrist(context.body.poseResolution.read(pose)).rotation,
      },
    };
  }
  const keyed: ReturnType<typeof placeHumanPathSamples<ISample>> = placeHumanPathSamples(
    observe,
    (sample: ISample): IAutoMovieRigidTransform => sample.frame,
    stopped,
    stroked.stops,
  );
  if (!keyed.success && keyed.value === null)
    return withContactWarnings({ ...keyed, value: null }, prepared);
  const { times, keys }: NonNullable<typeof keyed.value> = keyed.value!;
  const admittedEnd: number = keyed.success ? end : times.at(-1)!;
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
        start,
        end: admittedEnd,
        body: context.body,
        limb,
        command: "AutoMovieMotionHumanRepeat.of",
        ...(context.work === undefined ? {} : { work: context.work }),
        keys: times.map((time: number, index: number): IHumanLimbKey => {
          const { pose, goal, frame }: ISample = keys[index]!;
          return {
            type: index === 0 || index === times.length - 1 || stopped.has(time) ? "stop" : "pass",
            time,
            goal: {
              ...goal,
              rotation: frame.rotation,
            },
            pose: pose(),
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
