import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanApertureSeam,
  IAutoMovieHumanApertureSpan,
  IAutoMovieHumanLoftAperture,
} from "@automovie/interface";

import { humanApertureSeamDrawn } from "../internal/root-attachment/aperture-seam/humanApertureSeamDrawn";

/**
 * A slit opening's rim drawn on its base chains as the line it closes on: each
 * point of the trim loop keeps its phase and moves along its chain's station
 * until the surface stands on the slit's contact line, kept `closed` off it on
 * its own side, so the two lips meet and stay apart by place. The rim is a
 * curve on the lofted surface; nothing is moved after tessellation.
 *
 * A point whose move would leave its chain through a ring the chain shares
 * with a neighbour goes on on the neighbour: at the ring it takes the phase
 * of the same point on the neighbour's section (the ring's copy) and keeps
 * moving there. The station's rate is a difference taken inside the chain,
 * one-sided at its ends.
 */
export namespace AutoMovieHumanApertureSeam {
  /**
   * The trim loop of a slit with its points on the closing line.
   *
   * @param points The trim loop's points on their chains.
   * @param seam The slit's closing line.
   * @param chainOf The chain of a name.
   * @param across The chain beyond an end of a chain, at a phase of its ring, through the ring they share, or null.
   */
  export function drawn(
    points: readonly IAutoMovieHumanApertureSpan.IPoint[],
    seam: NonNullable<IAutoMovieHumanLoftAperture["seam"]>,
    chainOf: IAutoMovieHumanApertureSeam.DrawnChainOf,
    across: IAutoMovieHumanApertureSeam.DrawnAcross,
  ): IAutoMovieResult<IAutoMovieHumanApertureSpan.IPoint[], IAutoMovieGeometryError, null> {
    return humanApertureSeamDrawn(points, seam, chainOf, across);
  }
}
