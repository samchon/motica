import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeRoundaboutRide } from "../../architecture/AutoMovieArchetypeRoundaboutRide";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { UP } from "../world-axes/UP";
import { ROUNDABOUT_RATE } from "./ROUNDABOUT_RATE";
import { UNIT_SCALE } from "./UNIT_SCALE";

/**
 * A roundabout turned by a pusher on the ride's clock: the disc model
 * (`AutoMovieArchetypeRoundabout.disc`) turns about the spindle by the angle the pusher
 * drives until `release`, then coasts at the angular speed it had at release.
 * Bearing friction over a take's few seconds is neglected (provisional).
 *
 * @param placement The installed roundabout's world placement.
 * @param ride The driven angle and the release second.
 * @returns The disc's angle and frame on the ride's clock.
 * A release before the ride starts produces a finding.
 */
export function rideRoundabout(
  placement: IAutoMovieTransform,
  ride: AutoMovieArchetypeRoundaboutRide.IRideParams,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRoundaboutRide.IRideResult> {
  if (ride.release <= ROUNDABOUT_RATE)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "roundabout",
      axis: "release",
      value: ride.release,
      feasible: { kind: "range", minimum: ROUNDABOUT_RATE, maximum: null, unit: "s" },
      reason: "the pusher releases the disc after the ride starts",
      fix: "give a positive release second",
    });
  const released: number = ride.driven(ride.release);
  const speed: number = (released - ride.driven(ride.release - ROUNDABOUT_RATE)) / ROUNDABOUT_RATE;
  const spin: (angleDeg: number) => IAutoMovieTransform["rotation"] =
    AutoMovieEngineQuaternion.prepareAxisAngle(UP);
  function angle(t: number): number {
    return t <= ride.release
      ? ride.driven(Math.max(0, t))
      : released + speed * (t - ride.release);
  }
  return {
    success: true,
    value: {
      speed,
      angle,
      disc: (t: number): IAutoMovieTransform =>
        AutoMovieArchetypeFrame.compose(placement, {
          scale: UNIT_SCALE,
          translation: { x: 0, y: 0, z: 0 },
          rotation: spin(angle(t)),
        }),
    },
  };
}
