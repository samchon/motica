import type {
  IAutoMovieAngleRange,
  IAutoMovieJointAxes,
  IAutoMovieJointLimitClinical,
  IAutoMovieJointLimitRotation,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { swingConeAngle } from "../joint-rom/swingConeAngle";
import { ARTICULATED_ANGLE_ROUNDOFF } from "./ARTICULATED_ANGLE_ROUNDOFF";
import type { ArticulatedRotation } from "./ArticulatedRotation";
import type { ISwingTwistAngles } from "./ISwingTwistAngles";
import { prepareAdmitSwingTwist } from "./prepareAdmitSwingTwist";

/**
 * A spherical joint's limit. Clinical: each box holds its axis (a null box
 * makes the axis immobile) and, when declared, the combined swing cap
 * 2·acos(cos(f/2)·cos(a/2)). Cone and swing-twist: the swing-twist
 * decomposition about the joint's twist axis (Dobrowolski 2015), the swing
 * angle within the cone or reach and the twist within its interval.
 *
 * Authored clinical coordinates are checked as given. Derived swing and
 * twist allow floating-point rounding from trigonometry on a full turn.
 *
 * Each refusal names the bone, the quantity, its value in degrees and the
 * declared interval it leaves, as `Articulated <bone>.<quantity> <value>
 * violates its declared range [<min>, <max>]`: an immobile axis declares
 * `[0, 0]` and a swing `[0, <cap or reach>]`.
 */
export function prepareAdmitArticulatedRotation(
  bone: string,
  limit: IAutoMovieJointLimitRotation,
  axes: IAutoMovieJointAxes,
): (angles: ArticulatedRotation, turn: IAutoMovieQuaternion) => void {
  if (limit.type === "free") return (): void => {};
  if (limit.type === "clinical") {
    const c: IAutoMovieJointLimitClinical["constraint"] = limit.constraint;
    return (angles: ArticulatedRotation): void => {
      for (const axis of ["flexion", "abduction", "twist"] as const) {
        const value: number = angles[axis] ?? 0;
        const allowed: IAutoMovieAngleRange = c[axis] ?? IMMOBILE;
        if (value < allowed.min || value > allowed.max)
          refuse(bone, axis, value, allowed.min, allowed.max);
      }
      if (c.swingDeg !== undefined && c.swingDeg !== null) {
        const swing: number = swingConeAngle(
          angles.flexion ?? 0,
          angles.abduction ?? 0,
        );
        if (swing > c.swingDeg + ARTICULATED_ANGLE_ROUNDOFF)
          refuse(bone, "swing", swing, 0, c.swingDeg);
      }
    };
  }
  const read: (q: IAutoMovieQuaternion) => ISwingTwistAngles =
    prepareAdmitSwingTwist(axes.twist);
  const reach: number =
    limit.type === "cone" ? limit.swing : (limit.limit.reach ?? 180);
  const interval: IAutoMovieAngleRange =
    limit.type === "cone" ? limit.twist : limit.limit.twist;
  return (_angles: ArticulatedRotation, turn: IAutoMovieQuaternion): void => {
    const { swing, twist }: ISwingTwistAngles = read(turn);
    if (swing > reach + ARTICULATED_ANGLE_ROUNDOFF)
      refuse(bone, "swing", swing, 0, reach);
    if (
      twist < interval.min - ARTICULATED_ANGLE_ROUNDOFF ||
      twist > interval.max + ARTICULATED_ANGLE_ROUNDOFF
    )
      refuse(bone, "twist", twist, interval.min, interval.max);
  };
}

/** The range an immobile clinical axis declares. */
const IMMOBILE: IAutoMovieAngleRange = { min: 0, max: 0 };

function refuse(
  bone: string,
  quantity: string,
  value: number,
  min: number,
  max: number,
): never {
  throw new RangeError(
    `Articulated ${bone}.${quantity} ${value} violates its declared range [${min}, ${max}]`,
  );
}
