import { IAutoMovieVector3 } from "@automovie/interface";

/**
 * One subject's contribution to an event's sound source.
 *
 * It holds where the members are centered, how many there are, and how far
 * they lie from that center. A group's variance uses a uniform-box
 * approximation, and subjects combine by the parallel-axis identity.
 */
export interface ISoundMass {
  /**
   * Modeled center in the shot's world metre frame.
   *
   * Temporary subject records may borrow it.
   */
  centroid: IAutoMovieVector3;

  /** Equal-source member count supplied by the compiled subject. */
  count: number;

  /** Modeled mean squared radius about the centroid, in square metres. */
  variance: number;
}
