import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionWarp,
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanWarp,
  IAutoMovieMotionWarp,
  IAutoMoviePlantChain,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareAssembleHumanPosture } from "../body-kinematics/prepareAssembleHumanPosture";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { IPrepareHumanAdaptiveKnotsPoint } from "../posture-curves/IPrepareHumanAdaptiveKnotsPoint";
import { prepareHumanSeededKnotsResult } from "../posture-curves/prepareHumanSeededKnots";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import { prepareHumanLimbTrackResult } from "../prepared-tracks/prepareHumanLimbTrackResult";
import { prepareHumanRootTrack } from "../prepared-tracks/prepareHumanRootTrack";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import { prepareHumanWarpSkew } from "./prepareHumanWarpSkew";
import type { IHumanWarpMovementReader } from "./IHumanWarpMovementReader";
import type { IPrepareHumanWarpRootCarriedKey as ICarriedKey } from "./IPrepareHumanWarpRootCarriedKey";
import type { IPrepareHumanWarpRootCarriedSample as ICarriedSample } from "./IPrepareHumanWarpRootCarriedSample";
import type { IPrepareHumanWarpRootCarry as ICarry } from "./IPrepareHumanWarpRootCarry";
import type { IPrepareHumanWarpRootHeldLimb as IHeldLimb } from "./IPrepareHumanWarpRootHeldLimb";
import type { IPrepareHumanWarpRootRootReader as IRootReader } from "./IPrepareHumanWarpRootRootReader";
import { admitHumanWarpMask } from "./admitHumanWarpMask";
import { admitHumanWarpWindow } from "./admitHumanWarpWindow";
import { prepareHumanWarpMovement } from "./prepareHumanWarpMovement";
import { prepareHumanWarpRootCarriedPoint as carriedPoint } from "./prepareHumanWarpRootCarriedPoint";
import { prepareHumanWarpRootHeldLimbs as heldLimbs } from "./prepareHumanWarpRootHeldLimbs";
import { prepareHumanWarpRootPinned as preparePinned } from "./prepareHumanWarpRootPinned";
import { prepareHumanWarpRootRootAt as prepareRootAt } from "./prepareHumanWarpRootRootAt";

/** Bind the warped root and the recorded limbs over the authored window. */
export function prepareHumanWarpRoot<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWarp.IRoot<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const planned: IAutoMovieResult<ReturnType<typeof plan<Instant>>, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): ReturnType<typeof plan<Instant>> => plan(context, props));
  return planned.success ? planned.value : planned;
}

function plan<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanWarp.IRoot<Instant>,
): ReturnType<typeof prepareHumanWarpRoot<Instant>> {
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
  const rate: number = mask?.rotationRate ?? 1;
  const readBeneath: ReturnType<typeof prepareHumanBeneathObservation> =
    prepareHumanBeneathObservation(context, end);
  const warnings: IAutoMovieMotionError[] = [];
  const placed: IRootReader = prepareRootAt(context, end);
  const arrival: ReturnType<typeof readBeneath> = readBeneath(landTime);
  if (!arrival.success) return arrival;
  warnings.push(...(arrival.warnings ?? []));
  const landed: IAutoMovieRigidTransform = placed.at(landTime, arrival.value);
  const point: ReturnType<IHumanFrameReader["at"]> | undefined =
    props.point === undefined
      ? undefined
      : prepareLiveHumanFrame(context, props.point).at(
          (): IAutoMovieMotionHumanPosture => arrival.value, landTime,
        );
  if (point !== undefined && !point.success) return withContactWarnings(point, { warnings });
  warnings.push(...(point?.warnings ?? []));
  const landing: IAutoMovieRigidTransform = point?.value ?? landed;
  const pivoted: IAutoMovieVector3 | undefined =
    props.point === undefined ? undefined : landed.position;
  const opened: ReturnType<typeof readBeneath> = readBeneath(start);
  if (!opened.success) return withContactWarnings(opened, { warnings });
  warnings.push(...(opened.warnings ?? []));
  const opening: IAutoMovieRigidTransform = placed.at(start, opened.value);
  function path(t: number): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
    if (t === start || t === landTime)
      return { success: true, value: t === start ? opening.position : landed.position };
    const pose: ReturnType<typeof readBeneath> = readBeneath(t);
    return pose.success ? { ...pose, value: placed.at(t, pose.value).position } : pose;
  }
  const length: ReturnType<typeof prepareHumanWarpSkew> | undefined =
    mode === "skew" ? prepareHumanWarpSkew(path, start, landTime, context.offset) : undefined;
  if (length?.success === false) return withContactWarnings(length, { warnings });
  warnings.push(...(length?.warnings ?? []));
  const skew: ((t: number) => number) | undefined = length?.value;
  const target: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, props.target);
  const targetAtLanding: ReturnType<typeof target.at> = target.at(
    (): IAutoMovieMotionHumanPosture => arrival.value, landTime,
  );
  if (!targetAtLanding.success) return withContactWarnings(targetAtLanding, { warnings });
  warnings.push(...(targetAtLanding.warnings ?? []));
  const displacement: ReturnType<
    typeof AutoMovieEngineMotionWarp.prepareDisplacement
  > = AutoMovieEngineMotionWarp.prepareDisplacement(mask, pivoted);
  const turning: (t: number) => number =
    AutoMovieEngineMotionWarp.prepareTurn(start, landTime, rate);
  const about: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const moved: IHumanWarpMovementReader = prepareHumanWarpMovement({
    mode,
    opening: opening.position,
    landing: landed.position,
    skew,
    start,
    end: landTime,
  });
  // The root's turn and shift at a second: the displacement to the target
  // as it is read there, brought in by the mode's share.
  function carry(t: number, root: IAutoMovieRigidTransform, aim: IAutoMovieRigidTransform): ICarry {
    const warp: IAutoMovieMotionWarp.IDisplacement = displacement(
      landing,
      aim,
    );
    return {
      root,
      turn: about(warp.yaw * turning(t)),
      shift: AutoMovieEngineVector3.subtract(
        moved(root.position, warp.translation, t),
        root.position,
      ),
    };
  }
  const pinned: (limb: AutoMovieHumanLimb) => boolean = preparePinned(
    context.beneath ?? [],
    start,
    end,
  );
  const held: readonly IHeldLimb[] = heldLimbs(context, start, end).filter(
    ({ limb }: IHeldLimb): boolean => !pinned(limb),
  );
  const body: IAutoMovieMotionHumanBody = context.body;
  const chains: readonly IAutoMoviePlantChain[] = held.map(
    ({ limb }: IHeldLimb): IAutoMoviePlantChain => body.chains[limb]!.chain,
  );
  const demand:
    | ReturnType<IAutoMovieMotionHumanBody["poseResolution"]["prepareBones"]>
    | undefined =
    held.length === 0
      ? undefined
      : body.poseResolution.prepareBones(
          chains.flatMap(
            ({ lower, effector }: IAutoMoviePlantChain): AutoMovieHumanoidBone[] => [
              lower,
              effector,
            ],
          ),
        );
  const assemble: ReturnType<typeof prepareAssembleHumanPosture> | undefined =
    demand === undefined ? undefined : prepareAssembleHumanPosture(body);
  const sampled: ReturnType<typeof prepareHumanSeededKnotsResult<ICarriedSample>> =
    prepareHumanSeededKnotsResult<ICarriedSample>({
      start,
      end,
      tolerance: {
        kind: "absolute",
        absolute: AutoMovieEngineFilmTolerance.REFINEMENT,
      },
      requiredTimes: [
        landTime,
        ...placed.times(start),
        ...held.flatMap(({ start, end }: IHeldLimb): number[] => [start, end]),
      ],
      evaluate(t: number): IAutoMovieResult<IPrepareHumanAdaptiveKnotsPoint<ICarriedSample>, IAutoMovieMotionError, null> {
        const current: ReturnType<typeof readBeneath> =
          t === start ? opened : t === landTime ? arrival : readBeneath(t);
        if (!current.success) return current;
        if (t !== start && t !== landTime) warnings.push(...(current.warnings ?? []));
        const root: IAutoMovieRigidTransform =
          t === start ? opening : t === landTime ? landed : placed.at(t, current.value);
        const aim: ReturnType<typeof target.at> = t >= landTime
          ? targetAtLanding
          : target.at((): IAutoMovieMotionHumanPosture => current.value, t);
        if (!aim.success) return aim;
        if (t < landTime) warnings.push(...(aim.warnings ?? []));
        const read: IAutoMovieResult<IPrepareHumanAdaptiveKnotsPoint<ICarriedSample>, IAutoMovieMotionError, null> =
          readHumanValidation(context, (): IPrepareHumanAdaptiveKnotsPoint<ICarriedSample> => {
            const carried: ICarry = carry(t, root, aim.value);
            const position: IAutoMovieVector3 = AutoMovieEngineVector3.add(
              carried.root.position,
              carried.shift,
            );
            const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
              carried.turn,
              carried.root.rotation,
            );
            const pose: IAutoMoviePose | undefined = assemble?.(current.value).pose;
            return {
              values: [
                position.x,
                position.y,
                position.z,
                rotation.x,
                rotation.y,
                rotation.z,
                rotation.w,
              ],
              payload: {
                carry: carried,
                position,
                rotation,
                ...(pose === undefined
                  ? {}
                  : {
                      placed: {
                        pose: {
                          ...pose,
                          root: AutoMovieEngineTransform.of(position, rotation),
                        },
                        bones: demand!.map(pose),
                      },
                    }),
              },
            };
          }, t);
        return read;
      },
    });
  warnings.push(...(sampled.warnings ?? []));
  if (!sampled.success) return warnings.length === 0 ? sampled : { ...sampled, warnings };
  const { times, payloads }: typeof sampled.value = sampled.value;
  const keys: readonly ICarriedKey[] = times.map(
    (time: number, i: number): ICarriedKey => ({
      type: i === times.length - 1 ? "stop" : "pass",
      time,
      ...payloads[i]!,
    }),
  );
  const limbs: IAutoMovieMotionHumanPreparedLimb[] = [];
  for (const [index, heldLimb] of held.entries()) {
    const inside: readonly ICarriedKey[] = keys.filter(
      ({ time }: ICarriedKey): boolean =>
        time >= heldLimb.start && time <= heldLimb.end,
    );
    const { lower, effector }: IAutoMoviePlantChain = chains[index]!;
    const fitted: ReturnType<typeof prepareHumanLimbTrackResult> = prepareHumanLimbTrackResult({
      start: Math.max(start, heldLimb.start),
      end: Math.min(end, heldLimb.end),
      body: context.body,
      limb: heldLimb.limb,
      keys: inside.map(
        (
          { type, time, carry, placed }: ICarriedKey,
          i: number,
        ): IHumanLimbKey => {
          const { pose, bones }: NonNullable<ICarriedKey["placed"]> = placed!;
          const joint: IAutoMovieResolvedBone =
            bones[AutoMovieEngineBoneIndex[effector]]!;
          const bend: IAutoMovieResolvedBone =
            bones[AutoMovieEngineBoneIndex[lower]]!;
          return {
            type: i === inside.length - 1 ? "stop" : type,
            time,
            goal: {
              point: carriedPoint(carry, joint.worldPosition),
              rotation: AutoMovieEngineQuaternion.multiply(
                carry.turn,
                joint.worldRotation,
              ),
              bend: carriedPoint(carry, bend.worldPosition),
            },
            pose,
          };
        },
      ),
      command: "AutoMovieMotionHumanWarp.root",
      ...(context.work === undefined ? {} : { work: context.work }),
    });
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success) return { ...fitted, ...(warnings.length === 0 ? {} : { warnings }) };
    limbs.push(fitted.value);
  }
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      prepareHumanRootTrack({
        start,
        end,
        position: keys.map(
          ({
            type,
            time,
            position,
          }: ICarriedKey): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
            type,
            time,
            value: position,
          }),
        ),
        rotation: keys.map(
          ({
            type,
            time,
            rotation,
          }: ICarriedKey): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
            type,
            time,
            value: rotation,
          }),
        ),
      }),
      ...limbs,
    ],
  });
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
