import type { AutoMovieVector3Tuple } from "@automovie/interface";

/**
 * A fixed caliper-frame elliptic-radius field and its exact world gradient.
 */
export interface IHumanRootLevelField {
  /**
   * Dimensionless level.
   */
  value: (point: AutoMovieVector3Tuple) => number;
  /**
   * World gradient, per mm.
   */
  gradient: (point: AutoMovieVector3Tuple) => AutoMovieVector3Tuple;
}
