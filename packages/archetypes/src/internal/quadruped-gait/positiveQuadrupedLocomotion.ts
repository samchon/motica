import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";

/** Report a nonpositive SI time, speed or reference length. */
export function positiveQuadrupedLocomotion(
  value: number,
  axis: string,
): ReturnType<typeof refuseQuadrupedLocomotion> | null {
  return value <= 0 ? refuseQuadrupedLocomotion(axis, value, "supply a positive value") : null;
}
