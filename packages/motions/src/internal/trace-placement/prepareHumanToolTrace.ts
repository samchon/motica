import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import { humanStrokeSideOf } from "../repeat-placement/humanStrokeSideOf";
import { humanTracePathLayout } from "../trace-timing/humanTracePathLayout";
import type { IToolTrace } from "./prepare-human-tool-trace/IToolTrace";
import type { IToolTraceGoal } from "./prepare-human-tool-trace/IToolTraceGoal";
import { heldTip } from "./prepare-human-tool-trace/heldTip";
import { prepareToolTraceElbow } from "./prepare-human-tool-trace/prepareToolTraceElbow";
import { prepareToolTracePosition } from "./prepare-human-tool-trace/prepareToolTracePosition";
import { prepareToolTraceTimes } from "./prepare-human-tool-trace/prepareToolTraceTimes";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Bind a held material point, its distance clock and the arm's keys. */
export function prepareHumanToolTrace(
  context: IAutoMovieMotionHumanActionContext,
  props: IToolTrace,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { effector, frame, start } = props;
  if (
    (frame.type === "held" && frame.prop === effector.prop) ||
    ((frame.type === "root" || frame.type === "site") &&
      frame.entity === effector.prop)
  )
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "frame",
      value: frame,
      reason: "the course depends on the prop that follows it",
      fix: "express the course in the frame of a separate object or in the world",
    }, context.offset + start);
  if (effector.axis !== undefined)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "effector.axis",
      value: effector.axis,
      reason: "a tool trace fixes the opening turn relative to the course frame",
      fix: "align the tool before the stroke and name just its material point",
    }, context.offset + start);
  if (props.path.type !== "polyline")
    return refuseHumanMotion({
      performer: context.subject,
      kind: "parameter",
      axis: "path",
      value: props.path.type,
      reason: "a held-tool course uses straight segments",
      fix: "give the course as a polyline",
    }, context.offset + start);
  const layout: ReturnType<typeof humanTracePathLayout> = humanTracePathLayout(
    context,
    props.path,
    frame,
  );
  if (!layout.success) return layout;
  const points: readonly IAutoMovieVector3[] = layout.value;
  const clock: ReturnType<typeof prepareToolTraceTimes> = prepareToolTraceTimes(
    context,
    points,
    start,
    props.clock,
  );
  if (!clock.success) return clock;
  const times: readonly number[] = clock.value;
  const end: number = times[times.length - 1]!;

  const holder: ReturnType<typeof humanStrokeSideOf> = humanStrokeSideOf(context, effector, start);
  if (!holder.success) return holder;
  const side: AutoMovieHumanSide = holder.value;
  const limb: AutoMovieHumanLimb = side === "left" ? "leftArm" : "rightArm";
  if (context.body.chains[limb] === undefined)
    return refuseHumanMotion({
      performer: context.subject,
      kind: "participant",
      axis: "effector",
      value: effector.prop,
      reason: `the holding hand has no ${limb} chain to trace with`,
      fix: "use the hand of a body with a prepared arm chain",
    }, context.offset + start);
  const hand: "leftHand" | "rightHand" = side === "left" ? "leftHand" : "rightHand";
  const forearm: "leftLowerArm" | "rightLowerArm" = side === "left" ? "leftLowerArm" : "rightLowerArm";
  const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(
    context.body,
    props.elbow === undefined ? [hand, forearm] : [hand],
  );
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> | undefined =
    context.beneath?.length
      ? prepareAssembleHumanPosture(context.body)
      : undefined;
  const readFrame: ReturnType<typeof prepareLiveHumanFrame> =
    prepareLiveHumanFrame(context, frame);
  const elbow: IAutoMovieResult<ReturnType<typeof prepareToolTraceElbow>, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): ReturnType<typeof prepareToolTraceElbow> => prepareToolTraceElbow(context, side, props.elbow), start);
  if (!elbow.success) return elbow;
  const bindElbow: ReturnType<typeof prepareToolTraceElbow> = elbow.value;
  const entryBones: IAutoMovieResolvedBones = posed(context.entry.pose);
  const entryHandBone: IAutoMovieResolvedBone =
    entryBones[AutoMovieEngineBoneIndex[hand]]!;
  const entryHand: IAutoMovieRigidTransform = {
    position: entryHandBone.worldPosition,
    rotation: entryHandBone.worldRotation,
  };
  const tip: ReturnType<typeof heldTip> = heldTip(context, effector);
  if (!tip.success) return tip;
  const localTip: IAutoMovieVector3 =
    AutoMovieEngineRigidTransform.prepareLocalPoint(entryHand)(tip.value);
  const first: ReturnType<typeof beneath> = beneath(start);
  if (!first.success) return withContactWarnings(first, tip);
  const posture: IAutoMovieMotionHumanPosture = first.value;
  const openingPose: IAutoMoviePose = assemble?.(posture).pose ?? context.entry.pose;
  const openingBones: IAutoMovieResolvedBones =
    assemble === undefined ? entryBones : posed(openingPose);
  const placed: ReturnType<typeof readFrame.at> =
    readFrame.at((): IAutoMovieMotionHumanPosture => posture, start);
  if (!placed.success) return withContactWarnings(placed, tip, first);
  const opening: IAutoMovieRigidTransform = placed.value;
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.inverse(opening.rotation),
    openingBones[AutoMovieEngineBoneIndex[hand]]!.worldRotation,
  );
  const lever: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rotation,
    localTip,
  );
  const openingBend: IAutoMovieVector3 | undefined =
    props.elbow === undefined
      ? AutoMovieEngineRigidTransform.prepareLocalPoint(opening)(
          openingBones[AutoMovieEngineBoneIndex[forearm]]!.worldPosition,
        )
      : undefined;
  const input: string = `trace.${side}`;
  const keys: IHumanLimbKey[] = [];
  const warnings: IAutoMovieMotionError[] = [...(tip.warnings ?? [])];
  for (const [i, tip] of points.entries()) {
    const time: number = times[i]!;
    const observed: ReturnType<typeof beneath> = i === 0 ? first : beneath(time);
    if (!observed.success) return withContactWarnings(observed, { warnings });
    if (observed.warnings !== undefined) warnings.push(...observed.warnings);
    const under: IAutoMovieMotionHumanPosture = observed.value;
    const targetResult: IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> = i === 0
      ? placed
      : readFrame.at((): IAutoMovieMotionHumanPosture => under, time);
    if (!targetResult.success) return withContactWarnings(targetResult, { warnings });
    if (targetResult.warnings !== undefined) warnings.push(...targetResult.warnings);
    const target: IAutoMovieRigidTransform = targetResult.value;
    const goal: IToolTraceGoal = {
      point: AutoMovieEngineVector3.subtract(tip, lever),
      rotation,
    };
    const bend: ReturnType<typeof bindElbow> = bindElbow(under, time, target, goal, openingBend);
    if (!bend.success) return withContactWarnings(bend, { warnings });
    if (bend.warnings !== undefined) warnings.push(...bend.warnings);
    keys.push({
      type: "pass",
      time,
      pose: i === 0 ? openingPose : (assemble?.(under).pose ?? openingPose),
      frame: target,
      goal: {
        ...goal,
        ...bend.value,
        reach: "exact",
        freedom: { type: "fixed" },
      },
    });
  }
  const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
    start,
    end,
    body: context.body,
    limb,
    input,
    keys,
    position: prepareToolTracePosition,
    command: props.command,
    ...(context.work === undefined ? {} : { work: context.work }),
  });
  if (!track.success) return withContactWarnings(track, { warnings });
  return withContactWarnings({ ...track, value: prepareHumanPart({
    tracks: [track.value],
    inputs: [{ name: input, target: frame }],
  }) }, { warnings });
}
