import type {
  AutoMovieHumanLimb,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Report every unusable coordinate before the inverse kinematics solve.
 *
 * The solver needs a Euclidean position and a rotation it can normalize.
 * Drake a09e193 enforces these preconditions on positions in
 * multibody/inverse_kinematics/differential_inverse_kinematics_system.cc
 * and on quaternion coefficients in math/rotation_matrix.cc. Here a failed
 * rotation recovery would recurse. Preserve the offending fields in order
 * and leave the range of an exact goal to prepareAdmitHumanLimbReach.
 */
export function prepareAdmitHumanLimbGoal(
  limb: AutoMovieHumanLimb,
): (goal: IAutoMovieHumanLimbGoal, filmTime?: number) => IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
  return (goal: IAutoMovieHumanLimbGoal, filmTime?: number): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> => {
    const errors: IAutoMovieMotionError[] = [];
    if (goal.point === undefined) errors.push(missing("point"));
    else vector("point", goal.point);
    if (goal.bend === undefined) errors.push(missing("bend"));
    else vector("bend", goal.bend);
    if (goal.rotation !== undefined) quaternion("rotation", goal.rotation);
    if (goal.contact !== undefined) vector("contact", goal.contact);
    return errors.length === 0
      ? { success: true, value: goal }
      : { success: false, value: null, errors };

    function missing(field: string): IAutoMovieMotionError {
      return toHumanMotionError({
        kind: "parameter",
        axis: `${limb}.${field}`,
        value: undefined,
        feasible: null,
        reason: `the ${limb}'s goal has no ${field}`,
        fix: `give the goal its ${field}, world metres`,
      }, filmTime);
    }
    function malformed(
      field: string,
      value: object,
      text: string,
    ): IAutoMovieMotionError {
      return toHumanMotionError({
        kind: "parameter",
        axis: `${limb}.${field}`,
        value,
        feasible: null,
        reason: `the ${limb}'s goal ${field} (${text}) is not a finite number in every coordinate`,
        fix: "give the goal finite world coordinates",
      }, filmTime);
    }
    function vector(field: string, v: IAutoMovieVector3): void {
      if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z))
        return;
      errors.push(malformed(
        field,
        v,
        `x ${String(v.x)}, y ${String(v.y)}, z ${String(v.z)}`,
      ));
    }
    function quaternion(field: string, q: IAutoMovieQuaternion): void {
      if (
        Number.isFinite(q.x) &&
        Number.isFinite(q.y) &&
        Number.isFinite(q.z) &&
        Number.isFinite(q.w)
      )
        return;
      errors.push(malformed(
        field,
        q,
        `x ${String(q.x)}, y ${String(q.y)}, z ${String(q.z)}, w ${String(q.w)}`,
      ));
    }
  };
}
