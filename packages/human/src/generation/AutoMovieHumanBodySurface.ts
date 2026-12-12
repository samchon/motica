import type {
  IAutoMovieSolidMesh,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanBodySurface,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodySurfaceGenerate } from "../internal/body-surface/body-surface/humanBodySurfaceGenerate";

/**
 * Whole-body skin assembled from the calibrated chains and their events.
 *
 * A parent evaluates each contact ring once, including its pinch phases,
 * and shares its directed arcs with child chains by vertex index. Each
 * chain lofts at its bisection stations between owned rings, inherited arcs
 * or poles. Inherited rings use the existing section-phase rule and zipper;
 * the short pinch closure is shared by the adjacent children.
 *
 * Shared incidence does not qualify correspondence, regularity or the
 * inferred closures. Those obligations remain with reproduction review.
 * Triangle groups are named `<chain>/<k>` by their principal interval.
 */
export namespace AutoMovieHumanBodySurface {
  /**
   * Loft the whole calibrated body.
   *
   * @param calibration Shared chain coefficients, events and poles.
   */
  export function generate(
    calibration: IAutoMovieHumanBodyCalibration,
    details: IAutoMovieHumanBodySurface.GenerateDetails | undefined = undefined,
  ): IAutoMovieResult<IAutoMovieHumanBodySurface.IOutput, IAutoMovieSolidMesh.IError> {
    return humanBodySurfaceGenerate(calibration, details);
  }
}
