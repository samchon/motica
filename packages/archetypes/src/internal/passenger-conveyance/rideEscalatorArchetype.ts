import type {
  AutoMovieHumanSide,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeEscalator } from "../../architecture/AutoMovieArchetypeEscalator";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { profileEscalatorArchetype } from "./profileEscalatorArchetype";
import { stationEscalatorArchetype } from "./stationEscalatorArchetype";

/**
 * An escalator running at its rated speed in one direction, read on the ride's
 * clock: second 0 is when each named station holds its tread.
 *
 * Every tread moves along the step band (`AutoMovieArchetypeEscalator.station`) at the
 * rated speed and stays level. On the straight incline all treads move
 * together, so the inclined flight is one rigid frame translating along the
 * incline, which a climb on the moving steps reads. Each handrail moves at the
 * step band's speed, as EN 115-1 couples them, at the handrail height above the
 * tread under it.
 *
 * @param escalator The installed escalator.
 * @param placement Its world placement.
 * @param direction The running direction: `up` moves treads from the lower
 *   comb to the upper comb.
 * @returns The tread, flight and handrail frames on the ride's clock.
 */
export function rideEscalatorArchetype(
  escalator: Pick<
    AutoMovieArchetype<
      AutoMovieArchetypeEscalator.Affordance,
      AutoMovieArchetypeEscalator.Dimension
    >,
    "dimensions"
  >,
  placement: IAutoMovieTransform,
  direction: AutoMovieArchetypeEscalator.RideDirection,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEscalator.IRideResult> {
  const admission = profileEscalatorArchetype(escalator);
  if (!admission.success) return admission;
  const profile: AutoMovieArchetypeEscalator.IProfile = admission.value;
  const velocity: number = (direction === "up" ? 1 : -1) * profile.speed;
  const rise: number = Math.sin(profile.angle);
  const run: number = Math.cos(profile.angle);
  function at(offset: IAutoMovieVector3): IAutoMovieTransform {
    return AutoMovieArchetypeFrame.compose(
      placement,
      AutoMovieArchetypeFrame.upright(offset),
    );
  }
  function along(station: number, t: number): IAutoMovieVector3 {
    return stationEscalatorArchetype(profile, station + velocity * t);
  }
  const value: AutoMovieArchetypeEscalator.IRideResult = {
    profile,
    direction,
    tread: (station: number, t: number): IAutoMovieTransform =>
      at(along(station, t)),
    flight: (t: number): IAutoMovieTransform => {
      const travel: number = velocity * t;
      return at({ x: 0, y: travel * rise, z: travel * run });
    },
    handrail: (
      side: AutoMovieHumanSide,
      station: number,
      t: number,
    ): IAutoMovieTransform => {
      const under: IAutoMovieVector3 = along(station, t);
      return at({
        x: (side === "left" ? 1 : -1) * profile.rail,
        y: under.y + profile.handrail,
        z: under.z,
      });
    },
  };
  return { success: true, value };
}
