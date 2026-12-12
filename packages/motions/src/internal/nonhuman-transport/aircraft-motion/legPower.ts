import type { AutoMovieEngineMotionFlight } from "@automovie/engine";

import { climbPower } from "./climbPower";
import { PROPELLER_SPEEDS } from "./PROPELLER_SPEEDS";

/**
 * The engine speed a flight leg sets.
 *
 * A take-off runs at full power and a landing at idle. A straight leg or a
 * turn sets the power its path angle implies. A loop or a roll keeps the
 * power set before it.
 *
 * @param leg The leg.
 * @param previous The engine speed before the leg, revolutions per minute.
 * @returns Revolutions per minute.
 */
export function legPower(
  leg: AutoMovieEngineMotionFlight.ILeg,
  previous: number,
): number {
  switch (leg.type) {
    case "takeoff":
      return PROPELLER_SPEEDS.full;
    case "flare":
      return PROPELLER_SPEEDS.idle;
    case "climb":
      return climbPower(leg.angle);
    case "turn":
      return climbPower(leg.climb ?? 0);
    case "loop":
    case "roll":
      return previous;
  }
}
