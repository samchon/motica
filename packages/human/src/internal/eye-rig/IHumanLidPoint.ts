import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** One material sample of the aperture and its surrounding skin. */
export interface IHumanLidPoint {
  /** Rest position in eye-centred head axes, metres. */
  rest: AutoMovieVector3Tuple;

  /** Latitude towards +Z and elevation about +Z in radians. */
  latitude: number;
  elevation: number;

  /** Rest radial clearance in metres. */
  gap: number;

  /** Change in the two angles from rest to a symmetric blink. */
  spread: number;
  turn: number;

  /** Shelf roll on the closing branch, radians. */
  roll: number;

  /** Change in radial clearance as the anterior shelf rolls, metres. */
  lift: number;
}
