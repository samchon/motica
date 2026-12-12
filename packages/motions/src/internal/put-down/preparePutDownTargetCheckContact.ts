import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPutDown,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { STRIKING_ROLL_LIMITS } from "../striking-held/STRIKING_ROLL_LIMITS";
import { admitPutDownRigidFrame } from "./preparePutDownTargetRequireRigid";
import { readPutDownTargetSocketFrame } from "./preparePutDownTargetSocketFrame";
import { readPutDownTargetWorldSocket } from "./preparePutDownTargetWorldSocket";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/*
 * The rigid frame a prop is set on: a bone of the performer or another prop's
 * socket. The placement and the grasp chosen for it read this same frame, with
 * both sockets posed by their articulations at the entry.
 */
/**
 * Check the source socket's displayed fit at the moving transfer.
 * Parameter context: The receiving socket and film clock.
 * Parameter side: The hand carrying the source.
 * Parameter offset: The source prop frame kept in the wrist bone.
 * Returns: The check of the placement plan's contact posture at the seconds
 * from placement entry to transfer.
 * If the fitted source exceeds the position or
 * attitude bound.
 */
export function preparePutDownTargetCheckContact(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPutDown.IParams>,
  side: AutoMovieHumanSide,
  offset: IAutoMovieRigidTransform,
): (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieResult<true, IAutoMovieMotionError, null> {
  const { body, params } = context;
  const onto: IAutoMovieMotionHumanPutDown.IParamsOnto = params.onto!;
  const hand: number =
    side === "left"
      ? AutoMovieEngineBoneIndex.leftHand
      : AutoMovieEngineBoneIndex.rightHand;
  const via: ReturnType<typeof readPutDownTargetSocketFrame> | undefined =
    onto.via === undefined
      ? undefined
      : readPutDownTargetSocketFrame(context.prop(params.prop), onto.via);
  const socket: ReturnType<typeof readPutDownTargetWorldSocket> = readPutDownTargetWorldSocket(context.prop(onto.prop), onto.point);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const posed: ReturnType<typeof preparePoseBones> = preparePoseBones(body);
  return (posture, t) => {
    const grip: ReturnType<typeof admitPutDownRigidFrame> = admitPutDownRigidFrame(params.prop, offset, context.offset);
    if (!grip.success) return grip;
    const prop: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose(
        AutoMovieEngineRigidTransform.bone(
          posed(resolve(posture).pose)[hand]!,
        ),
      )(offset);
    const filmTime: number = context.offset + t;
    const carried: ReturnType<NonNullable<typeof via>> | undefined = via?.(filmTime);
    const receiving: ReturnType<typeof socket> = socket(filmTime);
    const warnings: readonly IAutoMovieMotionError[] = [...(carried?.warnings ?? []), ...(receiving.warnings ?? [])];
    if (carried?.success === false || !receiving.success) return {
      success: false,
      value: null,
      errors: [...(carried?.success === false ? carried.errors : []), ...(receiving.success ? [] : receiving.errors)],
      warnings,
    };
    const source: IAutoMovieRigidTransform =
      carried === undefined
        ? prop
        : AutoMovieEngineRigidTransform.prepareCompose(prop)(carried.value);
    const errors: ReturnType<typeof check> = check(source, receiving.value, filmTime);
    return errors.length === 0
      ? { success: true, value: true, ...(warnings.length === 0 ? {} : { warnings }) }
      : { success: false, value: null, errors, warnings };
  };
}

/**
 * Refuse a fitted source past the position or the attitude bound.
 */
function check(
  source: IAutoMovieRigidTransform,
  target: IAutoMovieRigidTransform,
  filmTime: number,
): readonly IAutoMovieMotionError[] {
  const errors: IAutoMovieMotionError[] = [];
  const missed: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(source.position, target.position),
  );
  if (missed > STRIKING_ROLL_LIMITS.MISS)
    errors.push(toHumanMotionError({
      kind: "reach",
      axis: "onto",
      value: missed,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: STRIKING_ROLL_LIMITS.MISS,
        unit: "m",
      },
      reason:
        "the fitted hand cannot align the held socket at the moving transfer",
      fix: "take a grasp that aligns both sockets, or bring the carrier closer",
    }, filmTime, source.position));

  // Use the 15-degree alignment bound of the static aperture placement specification.
  const angle: number =
    (AutoMovieEngineQuaternion.angle(source.rotation, target.rotation) * 180) /
    Math.PI;
  if (angle > 15)
    errors.push(toHumanMotionError({
      kind: "reach",
      axis: "onto",
      value: angle,
      feasible: { kind: "range", minimum: 0, maximum: 15, unit: "deg" },
      reason:
        "the fitted source and receiving socket attitudes differ at the moving transfer",
      fix: "take a grasp that aligns the socket attitudes, or turn the carrier",
    }, filmTime, source.position));
  return errors;
}
