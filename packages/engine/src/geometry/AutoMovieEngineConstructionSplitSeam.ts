import type {
  IAutoMovieResult,
  IAutoMovieConstructionSplitSeam,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { createConstructionSplitSeam } from "../internal/construction-split/createConstructionSplitSeam";
import { straightConstructionSplitSeam } from "../internal/construction-split/straightConstructionSplitSeam";

/**
 * A split's curved seam (`IAutoMovieConstructionSplit.IProfile`): the curve
 * both bands start from in place of the straight chord, in the seam plane that
 * holds the chord and the host end's outward normal.
 *
 * The curve is the clamped cubic spline, on chord-length parameters (mm)
 * between its knots, so it is parameterized by its own path and may run out
 * along the host before it turns across the end, through the seam's first end
 * (the host's end ring at phase `a`), the authored knots and its second end
 * (phase `b`). At each end its unit tangent is the line where the host's
 * tangent plane meets the seam plane: out of the host at the first end, into it
 * at the second. The seam therefore leaves both forks along the host's own
 * surface. Columns read it at equal arclength shares.
 */
export namespace AutoMovieEngineConstructionSplitSeam {
  /**
   * Build the seam, or the reason it cannot be built.
   *
   * @param input.host The host face's surface.
   * @param input.station The host's end station, mm.
   * @param input.into The station's sign out of the host.
   * @param input.seam The seam's host phases `[a, b]`, radians.
   * @param input.normal The host end section's unit normal out of the host.
   * @param input.knots The interior knots `[along, depth]`, mm.
   * @param input.heading A direction the plane holds in place of the end normal
   *   (`IAutoMovieConstructionSplit.IProfile.heading`), or absent.
   * @param matchCurvature Match each end's normal curvature to the host in the
   *   seam's direction. Each correction ends through second order at the
   *   next profile knot.
   * @returns The seam, or the refusal.
   */
  export function create(
    input: IAutoMovieConstructionSplitSeam.ICreateInput,
    matchCurvature?: boolean,
  ): IAutoMovieResult<IAutoMovieConstructionSplitSeam.ISeam, IAutoMovieGeometryError, null> {
    return createConstructionSplitSeam(input, matchCurvature);
  }

  /**
   * The straight chord between the seam's forks read as a seam, in the same
   * plane a curved one stands in, for a split into more than two whose seam
   * declares no profile.
   *
   * @param input.host The host face's surface.
   * @param input.station The host's end station, mm.
   * @param input.seam The seam's host phases `[a, b]`, radians.
   * @param input.normal The host end section's unit normal out of the host.
   * @param input.heading A direction the plane holds in place of the end normal
   *   (a composed end's bisector, `IAutoMovieConstructionSplit.ICompose`), or
   *   absent.
   * @returns The chord as a seam, or the refusal.
   */
  export function straight(
    input: IAutoMovieConstructionSplitSeam.IStraightInput,
  ): IAutoMovieResult<IAutoMovieConstructionSplitSeam.ISeam, IAutoMovieGeometryError, null> {
    return straightConstructionSplitSeam(input);
  }
}
