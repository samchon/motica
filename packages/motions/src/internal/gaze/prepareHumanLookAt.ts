import type { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGaze,
  IAutoMovieMotionHumanLook,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionInfluence,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { motionHumanChannel } from "../action-channels/motionHumanChannel";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareHumanArmSwing } from "../arm-trajectory/swing/prepareHumanArmSwing";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { humanInfluenceKeys } from "../motion-influence/humanInfluenceKeys";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IHumanTrackKeys } from "../prepared-tracks/IHumanTrackKeys";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import type { IHumanGazeFittedTrack as IFitted } from "./IHumanGazeFittedTrack";
import type { IHumanGazePreparation as IGaze } from "./IHumanGazePreparation";
import type { IHumanGazeShift as IShift } from "./IHumanGazeShift";
import type { ILookQuieted } from "./ILookQuieted";
import { prepareHumanGazeAim } from "./prepareHumanGazeAim";
import { prepareHumanGazeDirection } from "./prepareHumanGazeDirection";
import { prepareHumanGazeRequest as gaze } from "./prepareHumanGazeRequest";
import { prepareHumanGazeShift as prepareShift } from "./prepareHumanGazeShift";
import { prepareHumanLiveGazeKeys } from "./prepareHumanLiveGazeKeys";
import { quietLook } from "./quietLook";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Prepare the recruited gaze tracks against a live or fixed target. */
export function prepareHumanLookAt<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanLook.IAt<Instant>,
): IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedPart | null
> {
  const timed: IAutoMovieResult<IAutoMovieMotionInfluence, IAutoMovieMotionError, null> =
    props.phases.influence(props);
  if (!timed.success) return timed;
  const given: IAutoMovieMotionInfluence = timed.value;
  const recruit: IAutoMovieMotionHumanGaze.Recruit = props.recruit ?? "auto";
  const live: boolean = (props.track ?? "live") === "live";
  // Only the shares the recruited parts use are read and reported.
  const read: IGaze = gaze(context, recruit, props.cue !== undefined);
  type Frame = ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>;
  const readFrame: Frame = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: props.target,
    delay: props.delay,
  });
  const shift: ReturnType<typeof prepareShift> = prepareShift(
    context,
    { target: props.target, recruit },
    read,
    props.delay === undefined ? readFrame : undefined,
  );
  const turnsTrunk: boolean = recruit === "auto" || recruit === "trunk";
  // Gaze forward kinematics uses the carrier, trunk and head only. An arm
  // swing needs all channels for its collision check against the body.
  const gazeChannels: readonly AutoMovieMotionHumanChannel[] | undefined =
    turnsTrunk && props.hanging?.length ? undefined : ["root", "trunk", "head"];
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context, props.phases.end, gazeChannels);
  function measureShift(t: number): ReturnType<typeof shift> {
    const pose: ReturnType<typeof beneath> = beneath(t);
    if (!pose.success) return pose;
    return withContactWarnings(shift(t, pose.value), pose);
  }
  const first: ReturnType<typeof shift> = measureShift(given.start);
  if (!first.success) return withContactWarnings(first, timed);
  // A quiet eye moves the window to hold the gaze before and through the
  // aimed movement; the shift is measured again where the window opens.
  const quieted: IAutoMovieResult<ILookQuieted, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): ILookQuieted =>
      quietLook(context, props, given, first.value.measured.eyes),
    );
  if (!quieted.success) return withContactWarnings(quieted, timed, first);
  const quiet: ILookQuieted = quieted.value;
  const window: IAutoMovieMotionInfluence = quiet.window;
  const adjusted: ReturnType<typeof shift> | undefined =
    window.start === given.start ? undefined : measureShift(window.start);
  if (adjusted?.success === false)
    return withContactWarnings(adjusted, timed, first, quieted);
  const givenShift: IShift = first.value;
  const opening: IShift = adjusted?.value ?? givenShift;
  const turns: IAutoMovieMotionHumanLook.IMeasured = opening.measured;
  // The head and the trunk wait after the eyes for a target the performer
  // could not foresee, never past the window's close.
  const lag: number = Math.min(read.lag, window.end - window.start);
  function ramps(own: number, eyes: boolean): IAutoMovieMotionInfluence {
    const start: number = window.start + (eyes ? 0 : lag);
    const span: number = window.end - start;
    const rise: number =
      props.rise === undefined
        ? own
        : eyes
          ? Math.min(props.rise, own)
          : props.rise;
    const fall: number =
      props.fall === undefined
        ? own
        : eyes
          ? Math.min(props.fall, own)
          : props.fall;
    // A ramp pair longer than the window is shortened in proportion.
    const scale: number = rise + fall > span ? span / (rise + fall) : 1;
    return {
      start: start,
      end: window.end,
      rise: rise * scale,
      fall: fall * scale,
      peak: window.peak,
    };
  }
  const eyes: IAutoMovieMotionInfluence = ramps(turns.eyes, true);
  const head: IAutoMovieMotionInfluence = ramps(turns.head, false);
  const trunk: IAutoMovieMotionInfluence = ramps(turns.trunk, false);
  const hanging: readonly AutoMovieHumanSide[] =
    turnsTrunk && opening.split.trunk !== 0 ? (props.hanging ?? []) : [];
  // The gaze fitted once at each key, the target read there, the turn kept
  // on the side the opening's measure took: a target straight behind, whose
  // yaw crosses from +180 to -180, keeps the turn on that side.
  const direction: ReturnType<typeof prepareHumanGazeDirection> =
    prepareHumanGazeDirection(context.body);
  const aim: ReturnType<typeof prepareHumanGazeAim> = prepareHumanGazeAim(
    context.body,
    recruit,
    read.shares,
  );
  const swing: ReturnType<typeof prepareHumanArmSwing> | undefined =
    hanging.length === 0
      ? undefined
      : prepareHumanArmSwing(context.body, hanging);
  interface Key extends IFitted {
    base: IAutoMovieMotionHumanPosture;
  }
  function fit(t: number): IAutoMovieResult<Key, IAutoMovieMotionError, null> {
    // Only the two measured openings can coincide with a fitted landmark.
    // Their findings already precede this fit in the preparation result.
    const landmark: IShift | undefined =
      t === window.start ? opening : t === given.start ? givenShift : undefined;
    const pose: ReturnType<typeof beneath> = landmark === undefined
      ? beneath(t)
      : { success: true, value: landmark.posture };
    if (!pose.success) return pose;
    const entry: IAutoMovieMotionHumanPosture = pose.value;
    const measured: IShift | undefined = props.delay === undefined ? landmark : undefined;
    const frame: ReturnType<Frame> | undefined = measured === undefined ? readFrame(t) : undefined;
    if (frame?.success === false) return withContactWarnings(frame, pose);
    const point: IAutoMovieVector3 = measured?.point ?? frame!.value.position;
    const now: IAutoMovieMotionHumanGaze.IDirectionResult = measured?.measured ?? direction(entry, point);
    const aimed: IAutoMovieMotionHumanPosture = aim(
      entry,
      point,
      { eyes: 1, head: recruit === "eyes" ? 0 : 1, trunk: 1 },
      {
        pitch: now.pitch,
        yaw: now.yaw + 360 * Math.round((turns.yaw - now.yaw) / 360),
      },
    );
    const key: Key = {
      time: t,
      base: entry,
      posture: swing === undefined ? aimed : swing(aimed),
    };
    return withContactWarnings({ success: true, value: key }, pose, frame);
  }
  // The tracked joints share the same fits while each retains its own ramps.
  const channels: readonly IAutoMovieMotionInfluence[] = [
    eyes,
    ...(recruit === "eyes" ? [] : [head]),
    ...(turnsTrunk ? [trunk] : []),
  ];
  const times: number[] = [...new Set(
    channels.flatMap(({ start, end, rise, fall }: IAutoMovieMotionInfluence): number[] =>
      [start + rise, end - fall],
    ),
  )].sort((a: number, b: number): number => a - b);
  const hangsLeft: boolean = hanging.includes("left");
  const hangsRight: boolean = hanging.includes("right");
  const initial: ReturnType<typeof fit> = fit(live ? times[0]! : window.start);
  if (!initial.success)
    return withContactWarnings(initial, timed, first, quieted, adjusted);
  const firstFit: Key = initial.value;
  const arms: AutoMovieHumanoidBone[] = (
    Object.keys(firstFit.posture.joints) as AutoMovieHumanoidBone[]
  ).filter((bone: AutoMovieHumanoidBone): boolean => {
    const channel: ReturnType<typeof motionHumanChannel> = motionHumanChannel(bone);
    return (hangsLeft && channel === "leftArm") ||
      (hangsRight && channel === "rightArm");
  });
  const absolute: readonly AutoMovieHumanoidBone[] = [
    "leftEye", "rightEye",
    ...(recruit === "eyes" ? [] : (["neck", "head"] as const)),
    ...arms,
  ];
  const additive: readonly AutoMovieHumanoidBone[] =
    turnsTrunk ? ["spine", "chest"] : [];
  function value(bone: AutoMovieHumanoidBone, key: Key): IAutoMovieVector3 {
    const to: IAutoMovieMotionHumanPosture["joints"][AutoMovieHumanoidBone] = key.posture.joints[bone];
    const from: typeof to = additive.includes(bone) ? key.base.joints[bone] : undefined;
    return {
      x: (to?.[0] ?? 0) - (from?.[0] ?? 0),
      y: (to?.[1] ?? 0) - (from?.[1] ?? 0),
      z: (to?.[2] ?? 0) - (from?.[2] ?? 0),
    };
  }
  const fitted: ReturnType<typeof prepareHumanLiveGazeKeys<Key>> = withContactWarnings(
    live
      ? prepareHumanLiveGazeKeys<Key>([...absolute, ...additive], times, fit, value, firstFit)
      : { success: true, value: { times: [firstFit.time], keys: [firstFit] } },
    timed, first, quieted, adjusted, initial,
  );
  if (fitted.value === null) return noHumanMotionValue(fitted);
  const keys: readonly Key[] = fitted.value.keys;
  const certifiedEnd: number = fitted.success ? props.phases.end : fitted.value.times.at(-1)!;
  // The trunk's change is relative to the actual posture at each fitted key.
  function tracks(
    ramp: IAutoMovieMotionInfluence,
    bones: readonly AutoMovieHumanoidBone[],
    blend: "replace" | "add",
  ): IAutoMovieMotionHumanPreparedJoint[] {
    if (ramp.start >= certifiedEnd) return [];
    const window: IHumanTrackKeys = humanInfluenceKeys(ramp);
    return bones.map(
      (bone: AutoMovieHumanoidBone): IAutoMovieMotionHumanPreparedJoint =>
        prepareHumanJointTrack({
          ...window,
          end: Math.min(window.end, certifiedEnd),
          bone,
          blend,
          angles: keys.map(
            (key: Key): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
              type: live ? "pass" : "stop",
              time: key.time,
              value: value(bone, key),
            }),
          ),
        }),
    );
  }
  const duration: number = props.phases.end;
  const events: IAutoMovieMotionEvent[] = [
    {
      name: "gazeOn",
      time: Math.min(duration, window.start + eyes.rise),
    },
    {
      name: "settled",
      time: Math.min(
        duration,
        Math.max(
          eyes.start + eyes.rise,
          head.start + head.rise,
          trunk.start + trunk.rise,
        ),
      ),
    },
  ];
  return { ...fitted, value: prepareHumanPart({
    tracks: [
      ...(turnsTrunk
        ? tracks(trunk, additive, "add")
        : []),
      ...tracks(trunk, arms, "replace"),
      ...(recruit === "eyes"
        ? []
        : tracks(head, ["neck", "head"], "replace")),
      ...tracks(eyes, ["leftEye", "rightEye"], "replace"),
    ],
    events: events.filter(({ time }: IAutoMovieMotionEvent): boolean => time <= certifiedEnd),
    defaults: read.uses,
    variations: quiet.variations,
  }) };
}
