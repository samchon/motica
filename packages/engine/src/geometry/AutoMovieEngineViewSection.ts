import type {
  IAutoMovieCurveLengthMeasurement64,
  IAutoMovieGeometryError,
  IAutoMoviePolarSector,
  IAutoMovieQuarters,
  IAutoMovieResult,
  IAutoMovieViewSection,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineViewSection";

/**
 * One source section from four exact support extents and conic shoulders.
 *
 * Each rational quarter touches its two support lines with zero radial slope.
 * Its shoulder r has weight w=r/(1-r), with r=sqrt(2)-1 giving an ellipse.
 * Adjacent quarters keep their existing shared curvature, the smaller own
 * endpoint curvature. Incompatible ends use the convex rational G2 construction
 * in AutoMovieEngineViewConic, with a same-ray error bound of 1e-7 times the
 * short extent and support vanishing with curvature contrast.
 *
 * The conic is read directly. The knot list is a quadrature/inspection
 * partition, not a polar Hermite replacement. Girth measures the same rational
 * pieces with bounded native quadrature and geometric end enclosures; finite
 * measurement belongs to reach admission and every solved result must meet its
 * measured residual. Four exact guides and shoulder points retain their input
 * ownership. Final periodic phase fitting and station interpolation remain
 * separate from this source section.
 */
export namespace AutoMovieEngineViewSection {
  /** The conic shoulder of the ellipse, `sqrt(2) - 1`. */
  export const ELLIPSE = implementation.ELLIPSE;

  /** Shared positive guide curvatures, inverse millimetres. */
  export function curvatures(
    box: IAutoMovieViewSection.IBox,
    shoulders: IAutoMovieQuarters<number>,
  ): IAutoMovieQuarters<number> {
    return implementation.curvatures(box, shoulders);
  }

  /** Prepare the source section and its derived diagonal/girth observations. */
  export function of(
    box: IAutoMovieViewSection.IBox,
    shoulders: IAutoMovieQuarters<number>,
  ): IAutoMovieViewSection.ISection {
    return implementation.of(box, shoulders);
  }

  /**
   * Prepare only the source and its observation partition; leave measures at
   * zero.
   */
  export function bare(
    box: IAutoMovieViewSection.IBox,
    shoulders: IAutoMovieQuarters<number>,
  ): IAutoMovieViewSection.ISection {
    return implementation.bare(box, shoulders);
  }

  /**
   * Actual source radius and its two angular derivatives at any periodic angle.
   *
   * @throws Error for a failed source or a phase without an admitted ray;
   *   `AutoMovieEngineViewConic.read` of `section.conics` is the nullable
   *   reading.
   */
  export function radius(
    section: IAutoMovieViewSection.ISection,
    phi: number,
  ): IAutoMoviePolarSector.Jet {
    return implementation.radius(section, phi);
  }

  /**
   * Actual native-piece arclength, optionally in a fixed diagonal metric.
   * axisScale contains two finite nonzero dimensionless signed axis scales;
   * magnitudes determine the norm, and omitted scales preserve ordinary length.
   * Original sections/G2 controls stay unchanged; this returns no error bound.
   * Null when the source failed, a scale is zero or the quadrature admits no
   * positive length.
   */
  export function length(
    section: IAutoMovieViewSection.ISection,
    axisScale: readonly [number, number] | undefined = undefined,
  ): number | null {
    return implementation.length(section, axisScale);
  }

  /**
   * Two actual native target-refinement observations of the same mapped source.
   *
   * An unavailable native length is reported with its metric.
   */
  export function measure(
    section: IAutoMovieViewSection.ISection,
    axisScale?: IAutoMovieViewSection.IAxisScale,
  ): IAutoMovieResult<IAutoMovieCurveLengthMeasurement64, IAutoMovieGeometryError, null> {
    return implementation.measure(section, axisScale);
  }

  /** Admitted common-shoulder reach with original quarter departures. */
  export function range(
    box: IAutoMovieViewSection.IBox,
    departures: IAutoMovieQuarters<number> | undefined = undefined,
  ): IAutoMovieViewSection.IRange | null {
    return implementation.range(box, departures);
  }

  /**
   * Actual source section of a requested finite girth, or its explicit reach
   * diagnostic.
   */
  export function solve(
    producer: string,
    box: IAutoMovieViewSection.IBox,
    girth: number,
    departures: IAutoMovieQuarters<number> | undefined = undefined,
  ): IAutoMovieViewSection.ISolved {
    return implementation.solve(producer, box, girth, departures);
  }
}
