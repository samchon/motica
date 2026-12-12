import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";

/**
 * A point on a ring's edge, read at the same second: where a hand takes a rim.
 * Its +Y points out of the ring from its centre, its +Z along the edge.
 *
 * Dimensions are in metres. FIBA Basketball Equipment 2026 §§1.2.1, 1.2.4 specifies an inside
 * diameter of 0.450–0.459 m and a top edge 3.050 ± 0.006 m above the floor.
 * @see https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2026-equipment-v1-0.pdf
 */
export interface IAutoMovieMotionFrameTargetRing {
  /** The variant. */
  type: "ring";

  /** The ring's centre, +Y its axis. */
  of: IAutoMovieMotionFrameTarget;

  /**
   * The share round the ring from `of`'s +X toward its +Z, 0 to 1.
   *
   * @minimum 0
   * @maximum 1
   */
  share: number;

  /**
   * The ring's radius, metres. Defaults to the radius of a circular aperture
   * site, or half the site's aperture diameter.
   */
  radius?: number;
}
