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
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionError,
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
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { placeHumanFittedKeys } from "../prepared-tracks/placeHumanFittedKeys";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import type { IHumanLimbBeneath } from "../reach-placement/IHumanLimbBeneath";
import { prepareHumanLimbBeneath } from "../reach-placement/prepareHumanLimbBeneath";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { prepareHumanBeneath } from "../reference-frames/prepareHumanBeneath";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";
import { HUMAN_WARP_STEP } from "./HUMAN_WARP_STEP";
import type { IHumanWarpPrefix } from "./IHumanWarpPrefix";
import type { IHumanWarpMovementReader } from "./IHumanWarpMovementReader";
import type { IPrepareHumanWarpEffectorSample as IEffectorWarpSample } from "./IPrepareHumanWarpEffectorSample";
import { PREPARE_HUMAN_WARP_EFFECTOR_FIT_ROUNDS as FIT_ROUNDS } from "./PREPARE_HUMAN_WARP_EFFECTOR_FIT_ROUNDS";
import { PREPARE_HUMAN_WARP_EFFECTOR_FIT_TOLERANCE as FIT_TOLERANCE } from "./PREPARE_HUMAN_WARP_EFFECTOR_FIT_TOLERANCE";
import { admitHumanWarpMask } from "./admitHumanWarpMask";
import { admitHumanWarpWindow } from "./admitHumanWarpWindow";
import { prepareHumanWarpEffectorTurn as prepareTurn } from "./prepareHumanWarpEffectorTurn";
import { prepareHumanWarpMovement } from "./prepareHumanWarpMovement";

type IWarpEffectorResult = IAutoMovieResult<
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionError,
  IHumanWarpPrefix | null
>;
type IKeyFit = NonNullable<IHumanLimbKey["fitted"]>;

/** Warp the effector along the target frame while preserving its bound channels. */
export function prepareHumanWarpEffector<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWarp.IEffector<Instant>,
): IWarpEffectorResult {
  const planned: IAutoMovieResult<IWarpEffectorResult, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IWarpEffectorResult => plan(context, props));
  return planned.success ? planned.value : planned;
}

function plan<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWarp.IEffector<Instant>,
): IWarpEffectorResult {
  const start: number = props.phases.time(props.start);
  const window: ReturnType<typeof admitHumanWarpWindow> = admitHumanWarpWindow(
    props.phases.time(props.time),
    start,
    context,
  );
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
  const readInput: IHumanFrameReader["sampleResult"] | undefined =
    input === undefined
      ? undefined
      : prepareHumanFrame(context, input.target)().sampleResult;
  const delay: number = input?.delay ?? 0;
  const { chain, parent } = body.chains[limb]!;
  const effectorIndex: number = AutoMovieEngineBoneIndex[chain.effector];
  const lowerIndex: number = AutoMovieEngineBoneIndex[chain.lower];
  const parentIndex: number = AutoMovieEngineBoneIndex[parent!];
  const under: (t: number) => IAutoMovieMotionHumanPosture =
    prepareHumanBeneath(context, end);
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> =
    prepareAssembleHumanPosture(body);
  const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(body, [
    chain.effector,
    chain.lower,
    parent!,
  ]);
  const samples: Map<number, IEffectorWarpSample> = new Map();
  function source(t: number): IEffectorWarpSample {
    const found: IEffectorWarpSample | undefined = samples.get(t);
    if (found !== undefined) return found;
    const posture: IAutoMovieMotionHumanPosture = under(t);
    const pose: IAutoMoviePose = assemble(posture).pose;
    const bones: IAutoMovieResolvedBones = posed(pose);

    const sample: IEffectorWarpSample = {
      posture,
      pose,
      bones,
      point: pointOf(bones[effectorIndex]!),
    };
    samples.set(t, sample);
    return sample;
  }
  function pointOf(bone: IAutoMovieResolvedBone): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, lever),
    );
  }
  function point(t: number): IAutoMovieVector3 {
    return source(t).point;
  }
  const landing: IAutoMovieVector3 = point(landTime);
  const opening: IAutoMovieVector3 = point(start);
  const skew: ((t: number) => number) | undefined =
    mode === "skew"
      ? AutoMovieEngineMotionWarp.prepareSkew(
          point,
          start,
          landTime,
          HUMAN_WARP_STEP,
        )
      : undefined;
  const target: IHumanFrameReader["atResult"] = prepareHumanFrame(
    context,
    props.target,
  )().atResult;
  const targetAtLanding: ReturnType<typeof target> = target(landTime);
  if (!targetAtLanding.success) return targetAtLanding;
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
  const turn: (t: number) => IAutoMovieQuaternion = prepareTurn(
    context,
    props.frame ?? "world",
    side,
    (t: number): IAutoMovieMotionHumanPosture => source(t).posture,
    landTime,
  );
  const displacement: ReturnType<
    typeof AutoMovieEngineMotionWarp.prepareDisplacement
  > = AutoMovieEngineMotionWarp.prepareDisplacement(translated);
  const share: (t: number) => number =
    AutoMovieEngineMotionWarp.prepareShare(start, landTime);
  // The world shift of the effector at a second from where it is then.
  function shift(t: number, now: IAutoMovieVector3, aim: IAutoMovieRigidTransform): IAutoMovieVector3 {
    const whole: IAutoMovieVector3 = displacement(
      { position: landing, rotation: aim.rotation },
      aim,
    ).translation;
    return mode !== "scale"
      ? AutoMovieEngineVector3.scale(
          AutoMovieEngineQuaternion.rotateVector(turn(t), whole),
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
  const frames: Map<number, IAutoMovieMotionFrameSample> = new Map();
  const offsets: Map<number, IAutoMovieVector3> = new Map();
  const warnings: IAutoMovieMotionError[] = [...(targetAtLanding.warnings ?? [])];
  function offsetAt(t: number, now: IAutoMovieVector3): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    const found: IAutoMovieVector3 | undefined = offsets.get(t);
    if (found !== undefined) return { success: true, value: found };
    const aim: ReturnType<typeof target> = t >= landTime ? targetAtLanding : target(t);
    if (!aim.success) return aim;
    if (t < landTime) warnings.push(...(aim.warnings ?? []));
    if (readInput !== undefined) {
      const sample: ReturnType<typeof readInput> = readInput(t - delay);
      if (!sample.success) return sample;
      warnings.push(...(sample.warnings ?? []));
      frames.set(t, sample.value);
    }
    const value: IAutoMovieVector3 = shift(t, now, aim.value);
    offsets.set(t, value);
    return { success: true, value };
  }
  const keys: Map<number, IHumanLimbKey> = new Map();
  function key(t: number): IAutoMovieResult<IHumanLimbKey, IAutoMovieMotionError, null> {
    const found: IHumanLimbKey | undefined = keys.get(t);
    if (found !== undefined) return { success: true, value: found };
    const { pose, bones, point: now }: IEffectorWarpSample = source(t);
    const origin: IAutoMovieResolvedBone = bones[effectorIndex]!;
    const movedBy: ReturnType<typeof offsetAt> = offsetAt(t, now);
    if (!movedBy.success) return movedBy;
    const frame: IAutoMovieMotionFrameSample | undefined = frames.get(t);
    const offset: IAutoMovieVector3 = movedBy.value;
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
    keys.set(t, measured);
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
      const fitted: IAutoMovieSeededChainFit = fit(pose, next, []);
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
    fitResult(t: number): ReturnType<typeof key> {
      const fitted: IAutoMovieResult<ReturnType<typeof key>, IAutoMovieMotionError, null> =
        readHumanValidation(context, (): ReturnType<typeof key> => key(t), t);
      return fitted.success ? fitted.value : fitted;
    },
    error(keys: readonly IHumanLimbKey[], times: readonly number[]): IAutoMovieResult<
      (t: number) => IAutoMovieResult<number, IAutoMovieMotionError, null>,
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
      function deviation(t: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
        const sampled: IAutoMovieResult<IEffectorWarpSample, IAutoMovieMotionError, null> =
          readHumanValidation(context, (): IEffectorWarpSample => source(t), t);
        if (!sampled.success) return sampled;
        const { posture, point: now }: IEffectorWarpSample = sampled.value;
        const offset: ReturnType<typeof offsetAt> = offsetAt(t, now);
        if (!offset.success) return offset;
        return readHumanValidation(context, (): number => {
          const frame: IAutoMovieMotionFrameSample | undefined = frames.get(t);
          const desired: IAutoMovieVector3 = AutoMovieEngineVector3.add(now, offset.value);
          const read: IAutoMovieMotionHumanPosture = lay(
            t,
            frame === undefined ? [] : [frame],
            posture,
          );
          const displayed: IAutoMovieVector3 = pointOf(
            posed(assemble(read).pose)[effectorIndex]!,
          );
          return AutoMovieEngineVector3.distance(desired, displayed) /
            AutoMovieEngineFilmTolerance.REFINEMENT;
        }, t);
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
