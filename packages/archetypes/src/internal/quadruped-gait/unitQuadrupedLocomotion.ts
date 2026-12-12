import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";

/**
 * A unit fraction; touchdown phases separately exclude the endpoint one.
 */
export function unitQuadrupedLocomotion(
  value: number,
  axis: string,
): ReturnType<typeof refuseQuadrupedLocomotion> | null {
  return value < 0 || value > 1
    ? refuseQuadrupedLocomotion(axis, value, "supply a fraction from zero through one")
    : null;
}
