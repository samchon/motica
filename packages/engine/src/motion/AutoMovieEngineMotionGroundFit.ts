import type {
  IAutoMovieMotionGroundFit,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { FitReader } from "../internal/motion-ground-fit/FitReader";
import { groundFitOrientation } from "../internal/motion-ground-fit/groundFitOrientation";
import { groundFitPlane } from "../internal/motion-ground-fit/groundFitPlane";
import { groundFitPrepareFit } from "../internal/motion-ground-fit/groundFitPrepareFit";
import { groundFitPreparePlacement } from "../internal/motion-ground-fit/groundFitPreparePlacement";

/**
 * Fit a world ground plane through support points and place a body on it.
 */
export namespace AutoMovieEngineMotionGroundFit {
  /**
   * Place `+Y` along a known surface normal while `+Z` keeps its plan heading.
   * A single contact can use this when the terrain provides its normal.
   *
   * @param heading World heading, degrees about `+Y` from `+Z` toward `+X`.
   * @param normal Finite upward world direction. Its length is immaterial.
   * @returns The world rotation of the surface frame.
   * @throws {RangeError} When the normal does not point up, or is too steep to
   *   set the frame.
   */
  export function orientation(
    heading: number,
    normal: IAutoMovieVector3,
  ): IAutoMovieQuaternion {
    return groundFitOrientation(heading, normal);
  }

  /**
   * The least-squares height plane `y = a + b x + c z` through world points.
   *
   * The plane passes through the points' centroid; its slopes solve the centred
   * 2 × 2 block of the 3 × 3 normal equations of the height residuals (the
   * centring eliminates `a` exactly and keeps the system well scaled far from
   * the origin). Three or more points in general position give the unique
   * plane, so four points on a common plane give it exactly. When the points'
   * plan positions are collinear, or nearly so, below a relative determinant of
   * `1e-12`, only the slope along their line is determined; the plane then
   * keeps that slope and is level across it, the fit two hooves of a trot
   * diagonal or a two-wheeler's tyre patches have. Points at a single plan
   * position give a level plane at their mean height.
   *
   * @param points World points, metres.
   * @returns The plane, or a refusal for no points.
   */
  export function plane(
    points: readonly IAutoMovieVector3[],
  ): IAutoMovieMotionGroundFit.IResult<IAutoMovieMotionGroundFit.IPlane> {
    return groundFitPlane(points);
  }

  /**
   * Prepare the placement of a body on its support points.
   *
   * Fit the plane at the scaled, level positions of the support points. Keep
   * the centroid's world plan position and the body's heading when tilting.
   * Each residual is ground height minus placed point height in world metres,
   * in contact order.
   *
   * Preparation copies the local contacts and prepares their centroid in
   * linear time. A read applies the live scale to the centroid in constant
   * time and takes linear time to sample the ground, fit and report residuals.
   *
   * @param props The support points and the default ground.
   * @returns The reader of the level placement and optional live ground. It
   *   returns the placement, plane and residuals, or refuses no support point.
   */
  export function prepareFit(
    props: Omit<IAutoMovieMotionGroundFit.IProps, "placement">,
  ): FitReader<IAutoMovieMotionGroundFit.IFit> {
    return groundFitPrepareFit(props);
  }

  /**
   * Prepare a body placement from one ground height per support point.
   *
   * Uses the same plane and centroid as {@link prepareFit}. Preparation and
   * each read take linear time in the support count.
   *
   * @param props The support points and default ground, level at `y = 0` when absent.
   * @returns The reader of the level placement and optional live ground. It
   *   returns the fitted placement or refuses empty support.
   */
  export function preparePlacement(
    props: Omit<IAutoMovieMotionGroundFit.IProps, "placement">,
  ): FitReader<Pick<IAutoMovieMotionGroundFit.IFit, "placement">> {
    return groundFitPreparePlacement(props);
  }
}
