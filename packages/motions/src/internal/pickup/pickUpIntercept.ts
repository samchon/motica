import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
  AutoMovieEngineViolationCollector,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanPickUpMoving,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import { placePickUpTargetAlongGrip } from "./placePickUpTargetAlongGrip";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Resolve a mounted prop's closure frame and incoming translation before
 * planning the grasp.
 * Parameter context: The pickup's action context and displayed prop reader.
 * Parameter closeAt: Seconds from the action's start to closure.
 * Returns: The world-space closure frame, grasp target and incoming velocity.
 * When the closure, initial mount or sampled conveyor
 * path is unsupported.
 */
export function pickUpIntercept(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUpMoving>,
  closeAt: number,
): IAutoMovieResult<IPickUpInterceptResult, IAutoMovieMotionError, null> {
  /**
   * Report what the authored closure could not intercept.
   */
  function refuse(reason: string, filmTime: number = context.offset): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "parameter",
      axis: "closeAt",
      value: closeAt,
      reason,
      fix: `set closure within ${maximumTime} s and mount an unheld prop directly on a support translating steadily along the floor at up to ${maximumSpeed} m/s`,
    }, filmTime);
  }
  if (
    closeAt <= 0 ||
    closeAt > maximumTime ||
    context.offset + closeAt <= context.offset
  )
    return refuse(
      `the closure must be in (0, ${maximumTime}] s after the pickup starts`,
    );

  const moving: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, context.params.prop, closeAt);
  if (!moving.success) return moving;
  const prop: IAutoMovieMotionHumanPropReader = moving.value;
  const mount: IAutoMovieMotionHumanProp.IMounted | undefined =
    prop.prop.mounted;
  if (
    mount === undefined ||
    context.entry.holds.left === prop.prop.subject ||
    context.entry.holds.right === prop.prop.subject
  )
    return refuse(
      "interception requires a prop on its initial mount with neither hand already holding it",
    );
  const mounted: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, mount.prop, closeAt);
  if (!mounted.success) return mounted;
  const support: IAutoMovieMotionHumanPropReader = mounted.value;
  const socket: IAutoMovieAffordance | undefined =
    support.prop.affordances?.find(
      (affordance: IAutoMovieAffordance): boolean =>
        affordance.id === mount.point,
    );
  if (
    socket === undefined ||
    support.prop.motion === undefined ||
    support.prop.articulate !== undefined
  )
    return refuse(
      "interception requires a rigid socket on a directly driven support",
    );

  const frames: AutoMovieEngineViolationCollector =
    new AutoMovieEngineViolationCollector();
  frames.unitQuaternion(
    "socket.rotation",
    socket.frame.rotation,
    "socket rotation",
  );
  frames.unitQuaternion(
    "mount.rotation",
    mount.offset.rotation,
    "mount rotation",
  );
  if (frames.items.length !== 0)
    return refuse(`the mount frame is invalid: ${frames.items[0]!.expected}`);

  // Keep the mount's local transform once. A detached object can still carry
  // an initial mount declaration, but its displayed frame no longer follows it.
  const localPosition: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    socket.frame.translation,
    AutoMovieEngineQuaternion.rotateVector(
      socket.frame.rotation,
      mount.offset.position,
    ),
  );
  const localRotation: IAutoMovieRigidTransform["rotation"] =
    AutoMovieEngineQuaternion.multiply(
      socket.frame.rotation,
      mount.offset.rotation,
    );

  const from: IAutoMovieRigidTransform = prop.frame(context.offset);
  const to: IAutoMovieRigidTransform = prop.frame(context.offset + closeAt);
  const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    to.position,
    from.position,
  );
  const velocity: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    delta,
    1 / closeAt,
  );

  // This variant covers a slow conveyor with a constant horizontal trajectory.
  // The speed cap and frame tolerance are provisional domain bounds.
  const tolerance: number = 1e-6;
  if (
    Math.abs(velocity.y) > tolerance ||
    AutoMovieEngineVector3.length(velocity) <= tolerance ||
    AutoMovieEngineVector3.length(velocity) > maximumSpeed + tolerance
  )
    return refuse(
      "the mounted prop's translation exceeds the horizontal conveyor bounds",
      context.offset + closeAt,
    );
  // The callback authors a first-degree translation and constant rotation.
  // Its ends and its middle check that premise, as three points decide a
  // line; the velocity retains its signed world direction so either
  // direction along the belt is supported.
  for (const ratio of [0, 0.5, 1]) {
    const t: number = context.offset + closeAt * ratio;
    const sample: IAutoMovieRigidTransform =
      ratio === 0 ? from : ratio === 1 ? to : prop.frame(t);
    const carrier: IAutoMovieRigidTransform = support.frame(t);
    frames.unitQuaternion(
      "support.rotation",
      carrier.rotation,
      "support rotation",
    );
    frames.unitQuaternion("prop.rotation", sample.rotation, "prop rotation");
    if (frames.items.length !== 0)
      return refuse(
        `the conveyor frame at ${t} s is invalid: ${frames.items[0]!.expected}`,
        t,
      );

    if (
      AutoMovieEngineQuaternion.angle(
        sample.rotation,
        AutoMovieEngineQuaternion.multiply(carrier.rotation, localRotation),
      ) > tolerance ||
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          sample.position,
          AutoMovieEngineVector3.add(
            carrier.position,
            AutoMovieEngineQuaternion.rotateVector(
              carrier.rotation,
              localPosition,
            ),
          ),
        ),
      ) > tolerance
    )
      return refuse(
        "the prop's displayed frame does not follow its initial mount through closure",
        t,
      );
    if (
      AutoMovieEngineQuaternion.angle(from.rotation, sample.rotation) >
        tolerance ||
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(
          sample.position,
          AutoMovieEngineVector3.add(
            from.position,
            AutoMovieEngineVector3.scale(delta, ratio),
          ),
        ),
      ) > tolerance
    )
      return refuse(
        "the mounted prop's sampled frames turn or depart from uniform translation",
        t,
      );
  }
  const grasp: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(prop.prop, context.params.handle, context.offset + closeAt);
  if (!grasp.success) return grasp;
  const target: ReturnType<typeof placePickUpTargetAlongGrip<IAutoMovieMotionHumanGrasp.ITarget>> = placePickUpTargetAlongGrip(context, grasp.value.at(to));
  const warnings: readonly IAutoMovieMotionError[] = [...(grasp.warnings ?? []), ...(target.warnings ?? [])];
  if (!target.success) return warnings.length === 0 ? target : { ...target, warnings };
  const value: IPickUpInterceptResult = {
    target: target.value,
    frame: to,
    time: closeAt,
    velocity: { ...velocity, y: 0 },
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}

/**
 * The provisional maximum supported conveyor speed, in m/s.
 */
const maximumSpeed: number = 0.25;

/**
 * The provisional interception horizon, seconds.
 */
const maximumTime: number = 2;

/**
 * The record of `IPickUpInterceptResult`'s site.
 */
export interface IPickUpInterceptResult {
  /**
   * The grasp, including colliders, at closure.
   */
  target: IAutoMovieMotionHumanGrasp.ITarget;
  /**
   * The prop's displayed world frame at closure.
   */
  frame: IAutoMovieRigidTransform;
  /**
   * Seconds from action time zero to closure.
   */
  time: number;
  /**
   * The support's horizontal velocity in world metres per second.
   */
  velocity: IAutoMovieVector3;
}
