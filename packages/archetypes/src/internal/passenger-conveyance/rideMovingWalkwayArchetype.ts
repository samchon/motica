import type {
  AutoMovieHumanSide,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetypeMovingWalkway } from "../../architecture/AutoMovieArchetypeMovingWalkway";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { MOVING_WALKWAY_RAIL_OFFSET } from "./MOVING_WALKWAY_RAIL_OFFSET";

/**
 * A moving walkway's band running at a constant speed, read on the ride's
 * clock: at second 0 the band model (`AutoMovieArchetypeMovingWalkway.belt`) lies on the
 * walkway. The band translates along the walkway's `+Z` running `forward`, or
 * `-Z` running `backward`, and each handrail moves with it.
 *
 * @param walkway The installed walkway.
 * @param placement Its world placement.
 * @param ride The band speed and running direction.
 * @returns The band and handrail frames on the ride's clock.
 * Reports a finding for a speed that is not positive or
 *   exceeds EN 115-1's 0.75 m/s (KONE 5.4,
 *   https://www.kone.co.uk/Images/Escalator%20planning%20guide%20GBIR_tcm45-86614.pdf).
 */
export function rideMovingWalkwayArchetype(
  walkway: Pick<
    AutoMovieArchetype<
      AutoMovieArchetypeMovingWalkway.Affordance,
      AutoMovieArchetypeMovingWalkway.Dimension
    >,
    "dimensions"
  >,
  placement: IAutoMovieTransform,
  ride: AutoMovieArchetypeMovingWalkway.IRideParams,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeMovingWalkway.IRideResult> {
  // The greatest pallet band speed EN 115-1 permits, m/s.
  const maximum: number = 0.75;
  if (ride.speed <= 0 || ride.speed > maximum)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "movingWalkway",
      axis: "speed",
      value: ride.speed,
      feasible: { kind: "range", minimum: 0, maximum, unit: "m/s" },
      reason: "EN 115-1 permits a pallet band speed up to 0.75 m/s",
      fix: "run the band at a positive speed of at most 0.75 m/s",
    });
  const velocity: number =
    (ride.direction === "backward" ? -1 : 1) * ride.speed;
  const rail: number = walkway.dimensions.width! / 2 + MOVING_WALKWAY_RAIL_OFFSET;
  const height: number = walkway.dimensions.handrail!;
  return {
    success: true,
    value: {
      velocity,
      belt: (t: number): IAutoMovieTransform =>
        AutoMovieArchetypeFrame.compose(placement, AutoMovieArchetypeFrame.upright({ x: 0, y: 0, z: velocity * t })),
      handrail: (
        side: AutoMovieHumanSide,
        at: number,
        t: number,
      ): IAutoMovieTransform =>
        AutoMovieArchetypeFrame.compose(
          placement,
          AutoMovieArchetypeFrame.upright({
            x: (side === "left" ? 1 : -1) * rail,
            y: height,
            z: at + velocity * t,
          }),
        ),
    },
  };
}
