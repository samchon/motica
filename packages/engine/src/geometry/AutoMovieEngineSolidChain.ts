import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { solidChainFramed } from "../internal/solid-join/solidChainFramed";
import { solidChainSurface } from "../internal/solid-join/solidChainSurface";

/**
 * A lofted chain read as a solid surface: `u` its station in mm, `v` its phase
 * in radians with period `2 pi`.
 *
 * The derivatives are the actual local generating field's total2 combined with
 * frame/lift/relief product rules (`AutoMovieEngineLoftJet.at`). Qualification
 * requires actual native local2 or complete legacy station/basis2, plus the
 * frame derivatives (`AutoMovieEngineLoftJet.carries`). Missing required
 * physical derivatives refuse the surface rather than turning a finite Point0
 * into a different curve. An unframed layer's exact horizontal frame may be
 * supplied without changing its original scalar owner or compatibility
 * binding.
 *
 * The producer's explicit orientation is authoritative, including an annulus
 * whose storage origin is not an interior tube axis. Without it, the middle
 * station at phase 0 compares `S_u x S_v` with the section's radial direction,
 * and `mirrored` turns that inferred tube side. Either path requires a regular
 * 2-jet at this anchor; this local check does not certify the entire chain
 * against folds or nonfinite values elsewhere.
 */
export namespace AutoMovieEngineSolidChain {
  /**
   * The chain's twin that carries jets, so a host built without them (the
   * trunk's and the neck's horizontal layers, an arm chain not made C2) reads
   * as a solid surface.
   *
   * Each unframed layer takes its own plane, the level plane at its height
   * (`AutoMovieEngineLoftFrame.horizontal`), which is where the chain already
   * draws it. A chain whose layers all carry their coefficients' curvatures and
   * are all unframed keeps every coefficient jet, and its planes take their
   * exact station derivatives (the origin rising 1 mm per mm, the axes fixed),
   * so the twin is the same surface. Native local2 also permits that exact
   * frame supply without projection curvatures. Otherwise the source-aware
   * coordinator prepares ordinary fields by their natural spline, preserving
   * native compatibility rows, complete endpoint owners and actual frame
   * sources. This may declare ordinary between-layer interpolation, but never
   * substitutes another local field for an unavailable native physical
   * derivative.
   *
   * @param chain The chain; never modified.
   * @returns The twin; an unavailable actual-source boundary jet still prevents
   *   regular surface admission.
   */
  export function framed(
    chain: IAutoMovieLoftChain,
  ): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
    return solidChainFramed(chain);
  }

  /**
   * The chain as a solid surface, or null without carried jets, a valid
   * explicit sign and a finite regular middle anchor. Without an explicit sign,
   * the radial direction must additionally give a finite nonzero facing.
   * Explicit unavailable-jet and pure numeric admission failures return null;
   * malformed source ownership and actual callback errors still propagate.
   *
   * @param chain The chain; never modified, and the surface keeps reading it.
   * @returns The surface.
   */
  export function surface(
    chain: IAutoMovieLoftChain,
  ): IAutoMovieResult<IAutoMovieSolidSurface, IAutoMovieGeometryError, null> {
    return solidChainSurface(chain);
  }
}
