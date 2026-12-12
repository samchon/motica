import type { IAutoMovieVector3 } from "@automovie/interface";

/** The retained material point furthest from its target at a sampled pose. */
export interface ISupportStationMiss {
  /** Distance to the target, metres. */
  distance: number;

  /** Realized contact location, world metres. */
  point: IAutoMovieVector3;
}
