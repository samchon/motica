import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanHandFrame } from "../../authoring/AutoMovieMotionHumanHandFrame";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareSolveHumanPinch } from "../collider-placement/prepareSolveHumanPinch";
import type { IHumanFastenGeometry as IPrepareHumanFastenGeometryHumanFastenGeometry } from "../fastening/prepare-human-fasten-geometry/IHumanFastenGeometry";
import { prepare as prepareHumanFastenGeometryPrepare } from "../fastening/prepare-human-fasten-geometry/prepare";
import type { IHumanTurningButton as IPrepareHumanHandTurningButtonHumanTurningButton } from "../fastening/prepare-human-hand-turning-button/IHumanTurningButton";
import { prepare as prepareHumanHandTurningButtonPrepare } from "../fastening/prepare-human-hand-turning-button/prepare";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { orderHumanTracks } from "../part-composition/orderHumanTracks";
import { ZERO } from "../reference-frames/ZERO";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import type { IHumanLimbKey } from "./IHumanLimbKey";
import { COMMAND } from "./prepare-human-hand-fasten/COMMAND";
import { digitTracks } from "./prepare-human-hand-fasten/digitTracks";
import { pinchWrist } from "./prepare-human-hand-fasten/pinchWrist";
import { reachable } from "./prepare-human-hand-fasten/reachable";
import { steady } from "./prepare-human-hand-fasten/steady";
import { turningStroke } from "./prepare-human-hand-fasten/turningStroke";
import { prepareHumanLimbTrackResult } from "./prepareHumanLimbTrackResult";
import {
  prepareHumanStopScalarCurve,
} from "./prepareHumanStopScalarCurve";

/** Prepare a rigid pinch, its Cartesian stroke and the matching slider drive. */
export function prepareHumanHandFasten<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IFasten<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const { phases, side }: typeof props = props;
  const start: number = phases.time(props.start);
  const at: number = phases.time(props.time);
  const until: number = phases.time(props.holdEnd);
  const back: number | undefined =
    props.end === undefined ? undefined : phases.time(props.end);
  if (
    start < 0 ||
    at <= start ||
    until <= at ||
    (back !== undefined && back <= until) ||
    (back ?? until) > phases.end
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "at",
      value: { start, at, until, back },
      reason: "the approach, stroke and any return need positive time on the phase clock",
      fix: "order start, time, holdEnd and any end within the phases",
    }, context.offset + at);
  const contactEnd: number = back === undefined ? phases.end : until;
  const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
    AutoMovieMotionHumanPosture.prepareDisplay(
      context.body,
      context.entry.pose,
    );
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context);
  function pose(base: IAutoMovieMotionHumanPosture): IAutoMoviePose {
    return context.beneath?.length ? display(base) : context.entry.pose;
  }
  const hand: AutoMovieHumanoidBone = `${side}Hand`;
  const lower: AutoMovieHumanoidBone = `${side}LowerArm`;
  const upper: AutoMovieHumanoidBone = `${side}UpperArm`;
  const arm: readonly AutoMovieHumanoidBone[] = [hand, lower, upper];
  if (arm.some((bone: AutoMovieHumanoidBone): boolean => !context.body.topology.reachableBones.includes(bone)))
    return refuseHumanMotion({
      kind: "reach",
      axis: "fastener",
      value: side,
      reason: `the performer lacks the ${side} arm chain`,
      fix: "use a hand with a complete arm chain",
    }, context.offset + start);
  const bonesOf: ReturnType<typeof preparePoseBones> =
    preparePoseBones(context.body, arm);
  const opened: ReturnType<typeof beneath> = beneath(start);
  if (!opened.success) return opened;
  const startPose: IAutoMoviePose = pose(opened.value);
  const startBones: IAutoMovieResolvedBones = bonesOf(startPose);
  const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
    startBones[AutoMovieEngineBoneIndex[hand]]!,
  );
  const touch: IAutoMovieMotionHumanDefault.IValued = AutoMovieMotionHumanDefaults.value(
    context,
    { key: "contact.touch" },
  );
  const margin: IAutoMovieMotionHumanDefault.IValued = AutoMovieMotionHumanDefaults.value(
    context,
    { key: "reach.margin" },
  );
  const direction: "close" | "open" = props.direction ?? "close";
  const fastener: IAutoMovieMotionHumanHand.IFastener = props.fastener;
  const rotated: IAutoMovieResult<IPrepareHumanHandTurningButtonHumanTurningButton | undefined, IAutoMovieMotionError, null> =
    fastener.type === "button" && fastener.turn !== undefined
      ? prepareHumanHandTurningButtonPrepare(
          context,
          fastener,
          fastener.turn,
          direction,
          at,
          wrist.position,
          touch.value as number,
        )
      : { success: true, value: undefined };
  if (!rotated.success) return withContactWarnings(rotated, opened);
  const turning: typeof rotated.value = rotated.value;
  const bound: IAutoMovieResult<IPrepareHumanFastenGeometryHumanFastenGeometry, IAutoMovieMotionError, null> =
    turning === undefined
      ? prepareHumanFastenGeometryPrepare(
          context,
          fastener,
          direction,
          at,
          wrist.position,
          touch.value as number,
        )
      : { success: true, value: turningStroke(turning) };
  if (!bound.success) return withContactWarnings(bound, opened, rotated);
  const geometry: IPrepareHumanFastenGeometryHumanFastenGeometry = bound.value;
  const gap: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    geometry.thumb,
    geometry.index,
  );
  const width: number = AutoMovieEngineVector3.length(gap);
  context.work?.({
    kind: "fit",
    operation: "solveHumanPinch",
    command: COMMAND,
  });
  const grasped: ReturnType<ReturnType<typeof prepareSolveHumanPinch>> = reachable(
    prepareSolveHumanPinch(context.body, side)({ type: "width", width }, context.offset + at),
  );
  if (!grasped.success) return withContactWarnings(grasped, opened, rotated, bound);
  const pinch: IAutoMovieMotionHumanHand.IPinched = grasped.value;
  const warnings: IAutoMovieMotionError[] = [...(opened.warnings ?? []), ...(rotated.warnings ?? []), ...(bound.warnings ?? []), ...(grasped.warnings ?? [])];
  function decline(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return warnings.length === 0
      ? failure
      : { ...failure, warnings: [...warnings, ...(failure.warnings ?? [])] };
  }
  const pinched: IAutoMovieRigidTransform = pinchWrist(
    pinch,
    geometry,
    gap,
    wrist,
  );
  const wristInFace: IAutoMovieRigidTransform | undefined = turning === undefined
    ? undefined
    : AutoMovieEngineRigidTransform.prepareRelative(turning.first)(pinched);
  const fastened: IAutoMovieRigidTransform = turning === undefined
    ? {
        position: AutoMovieEngineVector3.add(pinched.position, geometry.delta),
        rotation: pinched.rotation,
      }
    : AutoMovieEngineRigidTransform.prepareCompose(turning.last)(wristInFace!);
  const { upperArm, forearm }: IAutoMovieMotionHumanActionContext["body"]["measure"] = context.body.measure;
  const reach: number = Math.sqrt(
    upperArm * upperArm + forearm * forearm +
      2 * upperArm * forearm * Math.cos(((margin.value as number) * Math.PI) / 180),
  );
  function key(
    time: number,
    base: IAutoMoviePose,
    target?: IAutoMovieRigidTransform,
    frame?: IAutoMovieRigidTransform,
    local?: IAutoMovieRigidTransform,
  ): IAutoMovieResult<IHumanLimbKey, IAutoMovieMotionError, null> {
    const bones: IAutoMovieResolvedBones = time === start
      ? startBones
      : bonesOf(base);
    const shown: IAutoMovieRigidTransform = target ?? AutoMovieEngineRigidTransform.bone(bones[AutoMovieEngineBoneIndex[hand]]!);
    if (target !== undefined) {
      const distance: number = AutoMovieEngineVector3.distance(
        bones[AutoMovieEngineBoneIndex[upper]]!.worldPosition,
        target.position,
      );
      if (distance > reach + AutoMovieEngineFilmTolerance.REFINEMENT)
        return refuseHumanMotion({
          kind: "reach",
          axis: "fastener",
          value: distance,
          feasible: { kind: "range", minimum: 0, maximum: reach, unit: "m" },
          reason: `the ${side} wrist needs ${distance} m of reach at ${time} s`,
          fix: "bring the fastener nearer to the reaching hand",
        }, context.offset + time, target.position);
    }
    const wristGoal: IAutoMovieRigidTransform = frame === undefined
      ? shown
      : (local ?? AutoMovieEngineRigidTransform.prepareRelative(frame)(shown));
    const elbow: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex[lower]]!.worldPosition;
    const value: IHumanLimbKey = {
      type: "stop",
      time,
      pose: base,
      ...(frame === undefined ? {} : { frame }),
      goal: {
        point: wristGoal.position,
        rotation: wristGoal.rotation,
        bend: frame === undefined
          ? elbow
          : AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(elbow),
        reach: "exact",
        ...(local === undefined ? {} : { freedom: { type: "fixed" } }),
      },
    };
    return { success: true, value };
  }
  const arriving: ReturnType<typeof beneath> = beneath(at);
  if (!arriving.success) return decline(arriving);
  warnings.push(...(arriving.warnings ?? []));
  const atBase: IAutoMovieMotionHumanPosture = arriving.value;
  const holding: ReturnType<typeof beneath> = beneath(until);
  if (!holding.success) return decline(holding);
  warnings.push(...(holding.warnings ?? []));
  const untilBase: IAutoMovieMotionHumanPosture = holding.value;
  // MoveIt's Cartesian interpolation takes a straight translation between
  // wrist poses. The two stop keys put it on the same Flash–Hogan curve as
  // the slider, with fixed rotation and a fixed digit posture over the stroke.
  const input: string | undefined = turning === undefined
    ? undefined
    : `fasten.${side}:${geometry.subject}:${geometry.thumbSite}`;
  const mid: number = (at + until) / 2;
  const middle: IAutoMovieRigidTransform | undefined = turning?.frame(0.5);
  const midpoint: ReturnType<typeof beneath> | undefined =
    middle === undefined ? undefined : beneath(mid);
  if (midpoint?.success === false) return decline(midpoint);
  warnings.push(...(midpoint?.warnings ?? []));
  const midBase: IAutoMovieMotionHumanPosture | undefined = midpoint?.value;
  const closing: ReturnType<typeof beneath> | undefined = back === undefined ? undefined : beneath(back);
  const backPose: IAutoMoviePose | undefined = closing?.success === true ? pose(closing.value) : undefined;
  if (closing?.success === true) warnings.push(...(closing.warnings ?? []));
  const stroke: ReturnType<typeof fit> = fit(
    start,
    turning === undefined && closing?.success !== false ? (back ?? phases.end) : contactEnd,
    [
      key(start, startPose, undefined, turning?.first),
      key(at, pose(atBase), pinched, turning?.first, wristInFace),
      ...(middle === undefined ? [] : [key(
        mid, pose(midBase!), AutoMovieEngineRigidTransform.prepareCompose(middle)(wristInFace!), middle, wristInFace,
      )]),
      key(until, pose(untilBase), fastened, turning?.last, wristInFace),
      ...(back === undefined || backPose === undefined || turning !== undefined ? [] : [key(back, backPose)]),
    ],
    input,
  );
  if (!stroke.success) return decline(stroke);
  warnings.push(...(stroke.warnings ?? []));
  const limbs: IAutoMovieMotionHumanPreparedLimb[] = [stroke.value];
  const returned: ReturnType<typeof fit> | undefined = closing?.success === false
    ? closing
    : turning === undefined || back === undefined
    ? undefined
    : fit(until, back, [key(until, pose(untilBase), fastened), key(back, backPose!)]);
  warnings.push(...(returned?.warnings ?? []));
  if (returned?.success === true) limbs.push(returned.value);
  const completion: number | undefined = returned?.success === false ? undefined : back;
  function fit(
    from: number,
    to: number,
    admitted: readonly ReturnType<typeof key>[],
    frame?: string,
  ): ReturnType<typeof prepareHumanLimbTrackResult> {
    const keys: IHumanLimbKey[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const checked of admitted) {
      if (checked.success) keys.push(checked.value);
      else errors.push(...checked.errors);
    }
    if (errors.length !== 0) return { success: false, value: null, errors };
    return reachable(prepareHumanLimbTrackResult({
      body: context.body,
      limb: `${side}Arm`,
      start: from,
      end: to,
      ...(frame === undefined ? {} : { input: frame }),
      keys,
      command: COMMAND,
      ...(context.work === undefined ? {} : { work: context.work }),
    }));
  }
  const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
  const part: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [...limbs, ...digitTracks(pinch, start, at, until, completion,
      returned?.success === false ? until : phases.end, startPose, completion === undefined ? undefined : backPose)],
    inputs: turning === undefined ? [] : [{ name: input!, target: turning.thumb }],
    drives: [{
      prop: geometry.subject,
      articulation: geometry.articulation,
      // Keep the authored travel at the strict stops in the placed action.
      travel: prepareHumanStopScalarCurve(
        { type: "stop", time: at, value: geometry.from },
        { type: "stop", time: until, value: geometry.to },
      ),
    }, ...(turning === undefined ? [] : [{
      prop: turning.subject,
      articulation: turning.hinge,
      travel: prepareHumanStopScalarCurve(
        {
          type: "stop",
          time: at,
          value: turning.angleFrom,
        },
        {
          type: "stop",
          time: until,
          value: turning.angleTo,
        },
      ),
    }])],
    contacts: [
      {
        part: hand,
        kind: "grip",
        region: `thumbPad${suffix}`,
        start: at / phases.end,
        end: contactEnd / phases.end,
        support: { kind: "prop", subject: geometry.subject, point: geometry.thumbSite, carries: false },
      },
      {
        part: hand,
        kind: "grip",
        region: `indexPad${suffix}`,
        start: at / phases.end,
        end: contactEnd / phases.end,
        support: {
          kind: "prop", subject: geometry.subject, carries: false,
          point: geometry.indexSite ?? geometry.thumbSite,
        },
      },
    ],
    events: [{ name: "pinched", time: at }, { name: "fastened", time: until }],
    defaults: [touch.use, margin.use],
  });
  const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(context.body, {
      ...part,
      tracks: orderHumanTracks(part.tracks, part.inputs),
      end: phases.end,
      interrupts: {},
    });
  const thumb: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
    AutoMovieMotionHumanHandFrame.prepareOfPose(context.body, side, "thumbPad");
  const index: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
    AutoMovieMotionHumanHandFrame.prepareOfPose(context.body, side, "indexPad");
  // The arm evaluator clamps joints. Check the displayed pads after that
  // clamp, since a fitted wrist goal alone does not establish contact.
  const checks: readonly (readonly [number, number, IAutoMovieMotionHumanPosture, IAutoMovieRigidTransform | undefined])[] = [
    [at, 0, atBase, turning?.first],
    ...(middle === undefined ? [] : [[mid, 0.5, midBase!, middle] as const]),
    [until, 1, untilBase, turning?.last],
  ];
  for (const [time, share, base, frame] of checks) {
    const inputs: IAutoMovieMotionFrameSample[] = frame === undefined
      ? []
      : [
          {
            transform: frame,
            velocity: ZERO,
            angularVelocity: ZERO,
            acceleration: ZERO,
          },
        ];
    const shown: IAutoMoviePose = display(read(time, inputs, undefined, base));
    const thumbPoint: IAutoMovieVector3 = frame?.position ?? AutoMovieEngineVector3.addScaled(geometry.thumb, geometry.delta, share);
    const indexPoint: IAutoMovieVector3 = frame === undefined
      ? AutoMovieEngineVector3.addScaled(geometry.index, geometry.delta, share)
      : AutoMovieEngineRigidTransform.preparePoint(frame)(turning!.indexLocal);
    const miss: number = Math.max(
      AutoMovieEngineVector3.distance(thumb(shown).point, thumbPoint),
      AutoMovieEngineVector3.distance(index(shown).point, indexPoint),
    );
    if (miss > AutoMovieEngineFilmTolerance.SITE)
      return decline(refuseHumanMotion({
        kind: "reach",
        axis: "fastener",
        value: miss,
        feasible: { kind: "range", minimum: 0, maximum: AutoMovieEngineFilmTolerance.SITE, unit: "m" },
        reason: `the displayed ${side} pinch misses its faces by ${miss} m at ${time} s`,
        fix: "move or turn the fastener so the hand can meet both faces",
      }, context.offset + time, thumbPoint));
  }
  const stabilized: ReturnType<typeof steady<Instant>> | undefined = props.steady === undefined
    ? undefined
    : steady(context, props, props.steady, at, contactEnd);
  if (stabilized?.success === false) return decline(stabilized);
  warnings.push(...(stabilized?.warnings ?? []));
  const value: IAutoMovieMotionHumanPreparedPart = stabilized === undefined ? part : joinHumanParts([part, stabilized.value]);
  return returned?.success === false
    ? { ...returned, value, warnings }
    : { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
