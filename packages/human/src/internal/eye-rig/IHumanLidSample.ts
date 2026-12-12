import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** A vertex in the lid band for one pose-space sample. */
export interface IHumanLidSample {
  /** Skinned position before projection in world metres. */
  posed: AutoMovieVector3Tuple;

  /** Position relative to the globe centre in head axes, metres. */
  point: AutoMovieVector3Tuple;

  /** Rest clearance along the vertex's ray from the globe centre, metres. */
  gap: number;

  /** Skinning shares of the two lid helpers. */
  upper: number;
  lower: number;

  /** Share of the band that follows the globe at this depth. */
  conform: number;
}
