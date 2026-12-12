import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * Read the shortest twist about the fixed hand contact axis in degrees.
 * The relative quaternion's scalar is the dot product used by Drake's
 * `ClosestQuaternion`. Project its vector onto the axis after choosing the
 * same hemisphere (Dobrowolski, arXiv:1506.05481).
 * @see https://github.com/RobotLocomotion/drake/blob/3111d8cc63b787f492f34824265f7a665bd7948f/math/quaternion.h
 */
export function pullTurn(
  from: IAutoMovieRigidTransform["rotation"],
  to: IAutoMovieRigidTransform["rotation"],
  axis: IAutoMovieVector3,
): number {
  const local: IAutoMovieRigidTransform["rotation"] = AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.inverse(from),
    to,
  );
  const along: number = AutoMovieEngineVector3.dot(local, axis);
  const sign: number = local.w < 0 || (local.w === 0 && along < 0) ? -1 : 1;
  return (360 / Math.PI) * Math.atan2(sign * along, sign * local.w);
}
