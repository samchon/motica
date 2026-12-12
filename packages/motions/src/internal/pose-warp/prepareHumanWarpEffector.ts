import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionWarp,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanWarp,
  IAutoMovieMotionWarp,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSeededChainFit,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareFitHumanLimb } from "../arm-pose-planning/prepareFitHumanLimb";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { prepareHumanNaturalBend } from "../body-kinematics/prepareHumanNaturalBend";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareLayPreparedLimb } from "../prepared-track-sampling/prepareLayPreparedLimb";
import { prepareReadPosedLimb } from "../prepared-track-sampling/prepareReadPosedLimb";
import type { HumanFittedKeyProbe } from "../prepared-tracks/HumanFittedKeyProbe";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { placeHumanFittedKeys } from "../prepared-tracks/placeHumanFittedKeys";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import type { IHumanLimbBeneath } from "../reach-placement/IHumanLimbBeneath";
import { prepareHumanLimbBeneath } from "../reach-placement/prepareHumanLimbBeneath";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathProjection } from "../reference-frames/prepareHumanBeneathProjection";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { prepareHumanWarpSkew } from "./prepareHumanWarpSkew";
import type { IHumanWarpOffset } from "./IHumanWarpOffset";
import type { IHumanWarpPrefix } from "./IHumanWarpPrefix";
import type { IHumanWarpMovementReader } from "./IHumanWarpMovementReader";
import type { IPrepareHumanWarpEffectorSample as IEffectorWarpSample } from "./IPrepareHumanWarpEffectorSample";
import { PREPARE_HUMAN_WARP_EFFECTOR_FIT_ROUNDS as FIT_ROUNDS } from "./PREPARE_HUMAN_WARP_EFFECTOR_FIT_ROUNDS";
import { PREPARE_HUMAN_WARP_EFFECTOR_FIT_TOLERANCE as FIT_TOLERANCE } from "./PREPARE_HUMAN_WARP_EFFECTOR_FIT_TOLERANCE";
import { admitHumanWarpMask } from "./admitHumanWarpMask";
import { admitHumanWarpWindow } from "./admitHumanWarpWindow";
import { prepareHumanWarpEffectorTurn as prepareTurn } from "./prepareHumanWarpEffectorTurn";
import { prepareHumanWarpMovement } from "./prepareHumanWarpMovement";

/** Warp the effector along the target frame while preserving its bound channels. */
export function prepareHumanWarpEffector<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWarp.IEffector<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IHumanWarpPrefix | null> {
  type IKeyFit = NonNullable<IHumanLimbKey["fitted"]>;
  const clock: IAutoMovieResult<readonly [number, number], IAutoMovieMotionError, null> =
    readHumanValidation(context, (): readonly [number, number] => [
      props.phases.time(props.start),
      props.phases.time(props.time),
    ]);
  if (!clock.success) return clock;
  const [start, requested]: readonly [number, number] = clock.value;
  const window: ReturnType<typeof admitHumanWarpWindow> =
    admitHumanWarpWindow(requested, start, context);
  if (!window.success) return window;
  const landTime: number = window.value;
  const end: number = props.phases.end;
  const masked: ReturnType<typeof admitHumanWarpMask> = admitHumanWarpMask(props.mask, context);
  if (!masked.success) return masked;
  const mask: IAutoMovieMotionWarp.IMask | undefined = masked.value;
  const mode: IAutoMovieMotionWarp.Mode = props.mode ?? "displace";
  if (props.effector.type !== "hand" && props.effector.type !== "foot")
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "effector",
      value: props.effector,
      reason: `a ${props.effector.type} has no limb goal a warp can move`,
      fix: "warp a hand or a foot, or warp the root with a point",
    }], start, context.entry.posture.root);
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const side: AutoMovieHumanSide = props.effector.side;
  const limb: AutoMovieHumanLimb =
    props.effector.type === "foot"
      ? side === "left"
        ? "leftLeg"
        : "rightLeg"
      : side === "left"
        ? "leftArm"
        : "rightArm";
  // The effector's point from the wrist or ankle, in the hand's or foot's
  // own frame.
  const lever: IAutoMovieVector3 =
    props.effector.type === "foot"
      ? context.body.surfaces.sockets[
          `${props.effector.point ?? "sole"}${side === "left" ? "Left" : "Right"}`
        ].point
      : humanHandPrepareOffset(
          context.body,
          side,
          props.effector.surface ?? "palm",
        )().point;
  const beneath: IHumanLimbBeneath | undefined = prepareHumanLimbBeneath(
    context,
    limb,
  )(landTime);
  const input: IAutoMovieMotionHumanPreparedInput | undefined = beneath?.input;
  const { chain, parent } = body.chains[limb]!;
  const effectorIndex: number = AutoMovieEngineBoneIndex[chain.effector];
  const lowerIndex: number = AutoMovieEngineBoneIndex[chain.lower];
  const parentIndex: number = AutoMovieEngineBoneIndex[parent!];
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [
    chain.effector,
    chain.lower,
    parent!,
  ]);
  const warnings: IAutoMovieMotionError[] = [];
  type Project = (
    posture: IAutoMovieMotionHumanPosture,
    frames: readonly IAutoMovieMotionFrameSample[],
  ) => IEffectorWarpSample;
  function bind(inputs: readonly IAutoMovieMotionHumanPreparedInput[]): Project {
    const index: number = input === undefined ? -1 : inputs.indexOf(input);
    if (input !== undefined && index === -1)
      throw new Error("The lower limb must use a joined input.");
    return (
      posture: IAutoMovieMotionHumanPosture,
      frames: readonly IAutoMovieMotionFrameSample[],
    ): IEffectorWarpSample => {
      const pose: IAutoMoviePose = assemble(posture).pose;
      const bones: IAutoMovieResolvedBones = posed(pose);
      return {
        posture,
        pose,
        bones,
        frame: index === -1 ? undefined : frames[index]!,
        point: pointOf(bones[effectorIndex]!),
      };
    };
  }
  const under: ReturnType<typeof prepareHumanBeneathProjection<IEffectorWarpSample>> =
    prepareHumanBeneathProjection(context, bind, end);
  function source(t: number): ReturnType<typeof under> {
    const observed: ReturnType<typeof under> = under(t);
    if (!observed.success) return observed;
    warnings.push(...(observed.warnings ?? []));
    return { success: true, value: observed.value };
  }
  function pointOf(bone: IAutoMovieResolvedBone): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, lever),
    );
  }
  function point(t: number): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    if (t === start || t === landTime) return { success: true, value: t === start ? opening : landing };
    const measured: ReturnType<typeof source> = source(t);
    return measured.success ? { ...measured, value: measured.value.point } : measured;
  }
  const landed: ReturnType<typeof source> = source(landTime);
  if (!landed.success) return landed;
  const opened: ReturnType<typeof source> = source(start);
  if (!opened.success) return withContactWarnings(opened, { warnings });
  const landing: IAutoMovieVector3 = landed.value.point;
  const opening: IAutoMovieVector3 = opened.value.point;
  const length: ReturnType<typeof prepareHumanWarpSkew> | undefined =
    mode === "skew" ? prepareHumanWarpSkew(point, start, landTime, context.offset) : undefined;
  if (length?.success === false) return withContactWarnings(length, { warnings });
  warnings.push(...(length?.warnings ?? []));
  const skew: ((t: number) => number) | undefined = length?.value;
  const target: IHumanFrameReader["at"] = prepareHumanFrame(
    context,
    props.target,
  )().at;
  const targetAtLanding: ReturnType<typeof target> = target(landTime);
  if (!targetAtLanding.success) return withContactWarnings(targetAtLanding, { warnings });
  const translated: IAutoMovieMotionWarp.IMask = {
    translation: mask?.translation,
    rotation: 0,
  };
  const moved: IHumanWarpMovementReader = prepareHumanWarpMovement({
    mode,
    opening,
    landing,
    skew: undefined,
    start,
    end: landTime,
  });
  const turn: ReturnType<typeof prepareTurn> = prepareTurn(
    context,
    props.frame ?? "world",
    side,
    landed.value.posture,
  );
  const displacement: ReturnType<
    typeof AutoMovieEngineMotionWarp.prepareDisplacement
  > = AutoMovieEngineMotionWarp.prepareDisplacement(translated);
  const share: (t: number) => number =
    AutoMovieEngineMotionWarp.prepareShare(start, landTime);
  // The world shift of the effector at a second from where it is then.
  function shift(t: number, posture: IAutoMovieMotionHumanPosture, now: IAutoMovieVector3, aim: IAutoMovieRigidTransform): IAutoMovieVector3 {
    const whole: IAutoMovieVector3 = displacement(
      { position: landing, rotation: aim.rotation },
      aim,
    ).translation;
    return mode !== "scale"
      ? AutoMovieEngineVector3.scale(
          AutoMovieEngineQuaternion.rotateVector(turn(posture), whole),
          skew?.(t) ?? share(t),
        )
      : AutoMovieEngineVector3.subtract(moved(now, whole, t), now);
  }
  const fit: ReturnType<typeof prepareFitHumanLimb> = prepareFitHumanLimb(
    body,
    limb,
  );
  const readLimb: ReturnType<typeof prepareReadPosedLimb> =
    prepareReadPosedLimb(body, limb);
  const natural: (wrist: IAutoMovieVector3) => IAutoMovieVector3 | null =
    props.effector.type === "hand"
      ? prepareHumanNaturalBend(context, side)
      : (): null => null;
  warnings.push(...(targetAtLanding.warnings ?? []));
  function offsetAt(t: number, sample: IEffectorWarpSample): IAutoMovieResult<IHumanWarpOffset, IAutoMovieMotionError, null> {
    const aim: ReturnType<typeof target> = t >= landTime ? targetAtLanding : target(t);
    if (!aim.success) return aim;
    if (t < landTime) warnings.push(...(aim.warnings ?? []));
    return { success: true, value: {
      offset: shift(t, sample.posture, sample.point, aim.value),
      frame: sample.frame,
    } };
  }
  function key(t: number): IAutoMovieResult<IHumanLimbKey, IAutoMovieMotionError, null> {
    const observed: ReturnType<typeof source> = t === start ? opened : t === landTime ? landed : source(t);
    if (!observed.success) return observed;
    const movedBy: ReturnType<typeof offsetAt> = offsetAt(t, observed.value);
    if (!movedBy.success) return movedBy;
    return fitKey(t, observed.value, movedBy.value);
  }
  function fitKey(
    t: number,
    sample: IEffectorWarpSample,
    movement: IHumanWarpOffset,
  ): ReturnType<typeof key> {
    const { pose, bones, point: now }: IEffectorWarpSample = sample;
    const origin: IAutoMovieResolvedBone = bones[effectorIndex]!;
    const { frame, offset }: IHumanWarpOffset = movement;
    const desired: IAutoMovieVector3 = AutoMovieEngineVector3.add(now, offset);
    const relative: (
      world: IAutoMovieRigidTransform,
    ) => IAutoMovieRigidTransform = frame === undefined
      ? (world: IAutoMovieRigidTransform): IAutoMovieRigidTransform => world
      : AutoMovieEngineRigidTransform.prepareRelative(frame.transform);
    const wrist: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      origin.worldPosition,
      offset,
    );
    const moving: boolean = AutoMovieEngineVector3.length(offset) > FIT_TOLERANCE;
    const elbow: IAutoMovieVector3 = bones[lowerIndex]!.worldPosition;
    const bend: IAutoMovieVector3 = moving
      ? (natural(wrist) ?? AutoMovieEngineVector3.add(elbow, offset))
      : elbow;
    const goal: IAutoMovieHumanLimbGoal & { rotation: IAutoMovieQuaternion } = {
      point: wrist,
      bend,
      rotation: origin.worldRotation,
    };
    const fitted: ReturnType<typeof followed> = moving
      ? followed(t, pose, goal, desired, relative)
      : { success: true, value: unchanged(pose, bones[parentIndex]!, relative) };
    if (!fitted.success) return fitted;
    const closed: IKeyFit = fitted.value;
    const local: IAutoMovieRigidTransform = closed.wrist!;
    const measured: IHumanLimbKey = {
      type:
        t === end || ((context.beneath?.length ?? 0) === 0 && t === start)
          ? "stop"
          : "pass",
      time: t,
      pose,
      goal: {
        point: local.position,
        rotation: local.rotation,
        bend: frame === undefined
          ? bend
          : AutoMovieEngineRigidTransform.prepareLocalPoint(frame.transform)(
              bend,
            ),
      },
      fitted: closed,
      ...(frame === undefined ? {} : { frame: frame.transform }),
    };
    return { ...fitted, value: measured };
  }

  function unchanged(
    pose: IAutoMoviePose,
    joint: IAutoMovieResolvedBone,
    relative: (world: IAutoMovieRigidTransform) => IAutoMovieRigidTransform,
  ): IKeyFit {
    const placed: ReturnType<typeof readLimb> = readLimb(
      { position: joint.worldPosition, rotation: joint.worldRotation },
      pose,
    );
    return {
      swivel: (placed.swivel * 180) / Math.PI,
      twist: (placed.twist * 180) / Math.PI,
      wrist: relative(placed),
    };
  }

  // Re-aim the wrist when an admitted limb pose cannot take the authored
  // turn. Keep the landing precise and reserve half the film tolerance for
  // interpolation elsewhere.
  function followed(
    t: number,
    pose: IAutoMoviePose,
    goal: IAutoMovieHumanLimbGoal & { rotation: IAutoMovieQuaternion },
    desired: IAutoMovieVector3,
    relative: (world: IAutoMovieRigidTransform) => IAutoMovieRigidTransform,
  ): IAutoMovieResult<IKeyFit, IAutoMovieMotionError, null> {
    const tolerance: number = t === landTime
      ? FIT_TOLERANCE
      : AutoMovieEngineFilmTolerance.REFINEMENT / 2;
    let next: IAutoMovieHumanLimbGoal & { rotation: IAutoMovieQuaternion } =
      goal;
    let error: number = Infinity;
    for (let i: number = 0; i < FIT_ROUNDS; ++i) {
      context.work?.({
        kind: "fit",
        operation: "fitHumanLimb",
        command: "AutoMovieMotionHumanWarp.effector",
      });
      const result: ReturnType<typeof fit> = fit(pose, next, [], undefined, undefined, context.offset + t);
      if (!result.success) return result;
      warnings.push(...(result.warnings ?? []));
      const fitted: IAutoMovieSeededChainFit = result.value;
      const closed: IAutoMovieResolvedBone = posed(fitted.pose)[effectorIndex]!;
      const miss: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        desired,
        pointOf(closed),
      );
      error = AutoMovieEngineVector3.length(miss);
      if (fitted.seed === null) break;
      if (error <= tolerance)
        return {
          success: true,
          value: {
            ...fitted.seed,
            wrist: relative({
              position: closed.worldPosition,
              rotation: closed.worldRotation,
            }),
          },
        };
      next = {
        ...next,
        point: AutoMovieEngineVector3.add(next.point, miss),
        bend: AutoMovieEngineVector3.add(next.bend, miss),
      };
    }
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "target",
      value: desired,
      reason: `the ${props.effector.type} cannot follow its warped path at ${t} s: it misses by ${error} m`,
      fix: "warp to a target the limb can reach with its hand or foot turned as authored",
    }], t, desired);
  }

  let certified: IAutoMovieMotionHumanPreparedLimb | undefined;
  const placed: ReturnType<typeof placeHumanFittedKeys<IHumanLimbKey>> = placeHumanFittedKeys<IHumanLimbKey>({
    type: "checked",
    times: [...new Set([start, landTime, end, ...(beneath?.track?.position.times ?? [])])]
      .filter((t: number): boolean => start <= t && t <= end)
      .sort((a: number, b: number): number => a - b),
    fitResult: key,
    error(keys: readonly IHumanLimbKey[], times: readonly number[]): IAutoMovieResult<
      HumanFittedKeyProbe<IHumanLimbKey>,
      IAutoMovieMotionError,
      null
    > {
      const track: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
        start,
        end: times.at(-1)!,
        body,
        limb,
        ...(input === undefined ? {} : { input: input.name }),
        keys,
        command: "AutoMovieMotionHumanWarp.effector",
        ...(context.work === undefined ? {} : { work: context.work }),
      });
      if (!track.success) return track;
      certified = track.value;
      const lay: ReturnType<typeof prepareLayPreparedLimb> =
        prepareLayPreparedLimb(body, input === undefined ? track.value : { ...track.value, source: 0 });
      function deviation(t: number): ReturnType<HumanFittedKeyProbe<IHumanLimbKey>> {
        const sampled: IAutoMovieResult<IEffectorWarpSample, IAutoMovieMotionError, null> =
          source(t);
        if (!sampled.success) return sampled;
        const { posture, point: now }: IEffectorWarpSample = sampled.value;
        const offset: ReturnType<typeof offsetAt> = offsetAt(t, sampled.value);
        if (!offset.success) return offset;
        const sample: IEffectorWarpSample = sampled.value;
        const movement: IHumanWarpOffset = offset.value;
        const desired: IAutoMovieVector3 = AutoMovieEngineVector3.add(now, movement.offset);
        const read: IAutoMovieMotionHumanPosture = lay(
          t,
          movement.frame === undefined ? [] : [movement.frame],
          posture,
        );
        const displayed: IAutoMovieVector3 = pointOf(
          posed(assemble(read).pose)[effectorIndex]!,
        );
        const error: number = AutoMovieEngineVector3.distance(desired, displayed) /
          AutoMovieEngineFilmTolerance.REFINEMENT;
        return error <= 1 ? error : {
          success: true,
          value: {
            error,
            fit: (): ReturnType<typeof key> => fitKey(t, sample, movement),
          },
        };
      }
      return { ...track, value: deviation };
    },
  });
  warnings.push(...(placed.warnings ?? []));
  function locate(finding: IAutoMovieMotionError): IAutoMovieMotionError {
    return finding.axis !== "to" || typeof finding.value !== "number" ? finding : {
      ...finding,
      performer: context.subject,
      location: { ...finding.location, subject: context.subject, filmTime: context.offset + finding.value },
    };
  }
  if (placed.value === null) {
    const failure: ReturnType<typeof noHumanMotionValue> = noHumanMotionValue(placed);
    return {
      ...failure,
      errors: failure.errors.map(locate),
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }
  const track: IAutoMovieMotionHumanPreparedLimb | undefined = certified;
  const last: number = placed.value.times.at(-1)!;
  if (track === undefined || track.end !== last)
    throw new Error("The certified effector path must carry its fitted limb track.");
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [track],
    inputs: input === undefined ? [] : [input],
  });
  return placed.success
    ? { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) }
    : {
        success: false,
        value: { ...value, end: last },
        errors: placed.errors.map(locate),
        ...(warnings.length === 0 ? {} : { warnings }),
      };
}
