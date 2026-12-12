import { PROPELLER_SPEEDS } from "./PROPELLER_SPEEDS";

/**
 * The engine speed a path angle implies: full power climbing, cruise power
 * level and idle descending.
 *
 * @param angle The path's angle above level, degrees.
 * @returns Revolutions per minute.
 */
export function climbPower(angle: number): number {
  return angle > 0
    ? PROPELLER_SPEEDS.full
    : angle < 0
      ? PROPELLER_SPEEDS.idle
      : PROPELLER_SPEEDS.cruise;
}
