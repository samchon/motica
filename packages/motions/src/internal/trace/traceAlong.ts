import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorHand,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrace,
  IAutoMoviePose,
  IAutoMovieRigidTransform,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import type { IHumanTraceSize } from "../trace-placement/IHumanTraceSize";
import { humanTraceExtremes } from "../trace-placement/humanTraceExtremes";
import { prepareHumanHandTraceTrack } from "../trace-placement/prepareHumanHandTraceTrack";
import { prepareHumanToolTrace } from "../trace-placement/prepareHumanToolTrace";
import { prepareHumanTraceContacts } from "../trace-placement/prepareHumanTraceContacts";
import type { IHumanTracePathSpan } from "../trace-timing/IHumanTracePathSpan";
import type { IHumanTraceTimed } from "../trace-timing/IHumanTraceTimed";
import { prepareHumanTraceSurfaceSpans } from "../trace-timing/prepareHumanTraceSurfaceSpans";
import { prepareHumanTraceTimed } from "../trace-timing/prepareHumanTraceTimed";
import { readHumanTraceSurfaceStops } from "../trace-timing/readHumanTraceSurfaceStops";
import type { IHeld } from "./IHeld";
import { handOf } from "./handOf";
import { holdAt } from "./holdAt";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Move a hand surface or a point of a held prop along a path over a window.
 */
export function traceAlong<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanTrace.IAlong<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  if (props.effector.type === "held") {
    if (props.contact !== undefined)
      return refuseHumanMotion({
        performer: context.subject,
        kind: "parameter",
        axis: "contact",
        value: props.contact,
        reason: "a bearing contact window can name a hand surface only",
        fix: "place the tool's material point with the course and its frame",
      }, context.offset);
    return prepareHumanToolTrace(context, {
      effector: props.effector,
      path: props.path,
      frame: props.frame,
      start: props.phases.time(props.start),
      clock: {
        type: "window",
        end: props.phases.time(props.end),
        ...(props.ratios === undefined ? {} : { ratios: props.ratios }),
      },
      ...(props.elbow === undefined ? {} : { elbow: props.elbow }),
      command: "AutoMovieMotionHumanTrace.along",
    });
  }
  const effector: ReturnType<typeof handOf> = handOf(context, props.effector);
  if (!effector.success) return effector;
  const hand: IAutoMovieMotionHumanEffectorHand = effector.value;
  const side: AutoMovieHumanSide = hand.side;
  const surface: IAutoMovieMotionHumanHand.Surface = hand.surface ?? "palm";
  const begins: number = props.phases.time(props.start);
  const ends: number = props.phases.time(props.end);
  const timing: ReturnType<typeof prepareHumanTraceTimed> = prepareHumanTraceTimed(context, {
    path: props.path,
    frame: props.frame,
    start: begins,
    end: ends,
    axis: "end",
    label: String(props.end),
    ...(props.ratios === undefined ? {} : { ratios: props.ratios }),
  });
  if (!timing.success) return timing;
  const traced: IHumanTraceTimed = timing.value;
  const size: IHumanTraceSize = traced.size;
  const readBeneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const frame: ReturnType<typeof prepareLiveHumanFrame> =
    prepareLiveHumanFrame(context, props.frame);
  const warnings: IAutoMovieMotionError[] = [...(timing.warnings ?? [])];
  const postures: Map<number, IAutoMovieMotionHumanPosture> = new Map();
  function observe(time: number): ReturnType<IHumanFrameReader["at"]> {
    const lower: ReturnType<typeof readBeneath> = readBeneath(time);
    if (!lower.success) return lower;
    if (lower.warnings !== undefined) warnings.push(...lower.warnings);
    const placed: ReturnType<typeof frame.at> =
      frame.at((): IAutoMovieMotionHumanPosture => lower.value, time);
    if (!placed.success) return placed;
    if (placed.warnings !== undefined) warnings.push(...placed.warnings);
    postures.set(time, lower.value);
    return placed;
  }
  function beneath(time: number): IAutoMovieMotionHumanPosture {
    return postures.get(time)!;
  }
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> | undefined =
    context.beneath?.length
      ? prepareAssembleHumanPosture(context.body)
      : undefined;
  function poseAt(time: number): IAutoMoviePose {
    return assemble?.(beneath(time)).pose ?? context.entry.pose;
  }
  const placed: ReturnType<typeof observe> = observe(begins);
  if (!placed.success) return withContactWarnings(placed, { warnings });
  const opening: IAutoMovieRigidTransform = placed.value;
  const opened: IAutoMoviePose = poseAt(begins);
  const holding: ReturnType<typeof holdAt> = holdAt(
    context,
    opened,
    opening,
    side,
    surface,
    humanTraceExtremes(traced),
    traced.points.length,
    begins,
  );
  if (!holding.success) return withContactWarnings(holding, { warnings });
  if (holding.warnings !== undefined) warnings.push(...holding.warnings);
  const held: IHeld = holding.value;
  const spans: readonly IHumanTracePathSpan[] = prepareHumanTraceSurfaceSpans(traced)(
    begins,
    ends,
  );
  const input: string = side === "left" ? "trace.left" : "trace.right";
  const track: ReturnType<typeof prepareHumanHandTraceTrack> = prepareHumanHandTraceTrack(context, {
        side,
        surface,
        ...(props.elbow === undefined ? {} : { elbow: props.elbow }),
        held,
        input,
        stops: traced.beats?.stops ?? readHumanTraceSurfaceStops(spans, begins, ends),
        ...(traced.beats === undefined ? {} : { beats: traced.beats.times }),
        touch: traced.uses.find((use) => use.key === "contact.touch")!
          .value as number,
        point: traced.local,
        beneath,
        pose: (time: number): IAutoMoviePose =>
          time === begins ? opened : poseAt(time),
        frame: (time: number): ReturnType<typeof observe> =>
          time === begins ? placed : observe(time),
  });
  if (!track.success) return withContactWarnings(track, { warnings });
  return withContactWarnings({ ...track, value: prepareHumanPart({
    tracks: [track.value],
    inputs: [{ name: input, target: props.frame }],
    contacts:
      props.contact === undefined
        ? []
        : prepareHumanTraceContacts(
            props.frame,
            side === "left" ? "leftHand" : "rightHand",
          )(spans, props.phases.end),
    defaults: traced.uses,
    variations: size.use === undefined ? [] : [size.use],
  }) }, { warnings });
}
