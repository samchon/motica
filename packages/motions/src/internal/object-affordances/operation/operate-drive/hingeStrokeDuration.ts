import {
  AutoMovieEnginePhysicalBalance,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanOperateMechanismHinge, IAutoMovieResult } from "@automovie/interface";

import type { IPart } from "./IPart";
import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The shortest rest-to-rest minimum-jerk stroke under the hand's torque limit.
 * Jolt Physics, `7f019b736a52c6ab2585583d588308cd50615292`,
 * `HingeConstraint::SolveVelocityConstraint` bounds dry hinge friction by a
 * constant torque. On this monotone fixed-axis stroke it always opposes travel.
 * The peak drive torque is that friction plus inertia times peak acceleration.
 */
export function hingeStrokeDuration(
  mechanism: IAutoMovieMotionHumanOperateMechanismHinge,
  load: IAutoMovieMotionHumanOperateMechanismHinge.ILoad,
  part: IPart | undefined,
  radius: number,
  filmTime?: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (mechanism.hinge !== undefined || part?.line === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "kind.load",
      value: mechanism.at,
      reason: "a force-limited stroke needs the prop's own hinge and a contact that moves with it",
      fix: "use a handle on a native hinge and omit the explicit hinge point",
    }, filmTime);
  const { inertia, frictionTorque, maxForce }: IAutoMovieMotionHumanOperateMechanismHinge.ILoad = load;
  if (inertia <= 0 || frictionTorque < 0 || maxForce <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "kind.load",
      value: load,
      reason: "hinge inertia and maximum hand force must be positive and friction torque must be nonnegative",
      fix: "give the moving assembly's inertia and friction torque and a positive hand force budget",
    }, filmTime);
  if (mechanism.swing === 0) return { success: true, value: 0 };
  if (radius <= 0)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "kind.at",
      value: mechanism.at,
      reason: "a hand on the hinge axis cannot apply torque to the leaf",
      fix: "name a contact away from the hinge axis",
    }, filmTime);
  const breakawayForce: number = frictionTorque / radius;
  if (maxForce <= breakawayForce)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "kind.load.maxForce",
      value: maxForce,
      feasible: {
        kind: "range",
        minimum: breakawayForce,
        maximum: null,
        unit: "N",
        open: "minimum",
      },
      reason: `a ${radius} m lever needs more than ${breakawayForce} N to turn this hinge`,
      fix: "increase the available force or use a contact farther from the hinge axis",
    }, filmTime);
  const travel: number = Math.abs(mechanism.swing) * AutoMovieEngineQuaternion.DEG2RAD;
  const acceleration: number = ((maxForce - breakawayForce) * radius) / inertia;
  const value: number = Math.sqrt(
    (AutoMovieEnginePhysicalBalance.MINIMUM_JERK * travel) / acceleration,
  );
  return { success: true, value };
}
