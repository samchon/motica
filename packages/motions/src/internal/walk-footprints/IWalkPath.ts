import type { IAutoMovieVector3 } from "@automovie/interface";

/** A fixed floor polyline read by horizontal arc length in metres. */
export interface IWalkPath {
  /**
   * Total length, metres.
   */
  length: number;

  /** The arc length of each waypoint, in metres. */
  knots: readonly number[];

  /**
   * The point at an arc length, clamped to the ends.
   * Parameter s: Arc length, metres.
   * Returns: The floor point.
   */
  at(s: number): IAutoMovieVector3;

  /**
   * The arc length of the polyline's point nearest a floor point: each
   * segment's closest point, the nearest of them, the first on a tie.
   * Parameter point: The floor point, world metres; `y` is not read.
   * Returns: Arc length, metres.
   */
  nearest(point: IAutoMovieVector3): number;

  /**
   * The heading of the chord across an arc length's neighbourhood, degrees
   * about +Y (0 faces +Z).
   * Parameter width: Half the neighbourhood, metres.
   * Returns: The heading at an arc length, metres.
   */
  prepareHeading(width: number): (s: number) => number;
}
