import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare a rigid anchor's horizontal constant-velocity motion: its frame at a
 * film second in closed form, `position + velocity · t` with the rotation
 * fixed, and the velocity it declares, as a Godot `StaticBody3D` declares
 * `constant_linear_velocity`.
 *
 * Preparation normalizes the rotation and freezes the velocity once. A read
 * is one scaled addition.
 */
export function prepareBaseRopeTranslation(
  props: IAutoMovieMotionHumanBase.IRopeTranslation,
): IAutoMovieResult<IAutoMovieMotionHumanProp.IMotion, IAutoMovieMotionError, null> {
  const { frame, velocity } = props;
  if (velocity.y !== 0)
    return refuseHumanMotion({
      kind: "parameter", axis: "velocity", value: velocity,
      reason: "a translating rope moves in the floor plane",
      fix: "give metres per second along X and Z, with zero Y",
    });
  const { position, rotation } = frame;
  const norm: number = Math.hypot(
    rotation.x,
    rotation.y,
    rotation.z,
    rotation.w,
  );
  if (norm === 0)
    return refuseHumanMotion({
      kind: "parameter", axis: "frame", value: frame,
      reason: "the anchor requires a nonzero rotation quaternion",
      fix: "give the prop's world frame at film time zero",
    });
  const origin: IAutoMovieVector3 = { ...position };
  const turn: Readonly<IAutoMovieQuaternion> = Object.freeze(
    AutoMovieEngineQuaternion.normalize(rotation),
  );
  const rate: Readonly<IAutoMovieVector3> = Object.freeze({ ...velocity });
  const read: (film: number) => IAutoMovieRigidTransform = (
    film: number,
  ): IAutoMovieRigidTransform => ({
    position: AutoMovieEngineVector3.addScaled(origin, rate, film),
    rotation: turn,
  });
  return { success: true, value: Object.freeze(Object.assign(read, { velocity: rate })) };
}
