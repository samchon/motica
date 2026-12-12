import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanApertureSpan,
  IAutoMovieHumanBodyApertures,
  IAutoMovieHumanBranchEvent,
  IAutoMovieHumanConstructionPath,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodySurfaceOpeningOpen } from "../internal/body-surface/body-surface-opening/humanBodySurfaceOpeningOpen";

/**
 * An opening closed from its trim (`AutoMovieHumanApertureSpan`): the rim's
 * vertices on their chains (a slit's drawn on the line it closes on,
 * `AutoMovieHumanApertureSeam`), the zipper from the chains' hole to them, and
 * the lid band (an eye) or the pocket (a nostril) built from each chain's own
 * derivative across the loop. The rim's points are kept as the opening's rim
 * (`IAutoMovieHumanSurfaceContext.rims`).
 *
 * A rim on one chain is zipped to its hole in that chain's chart. A rim on two
 * chains is zipped in the opening's own plane (its outline's lateral and up
 * axes), where every rim point and every hole vertex is the surface at its own
 * chain's chart point, since the two chains' charts are not one chart.
 */
export namespace AutoMovieHumanBodySurfaceOpening {
  /**
   * Close one opening.
   *
   * @param context The surface's buffers, holes and roots.
   * @param prepared The opening.
   * @param span Its trim on its chains.
   * @param events The calibration's events, which name the rings chains share.
   */
  export function open(
    context: IAutoMovieHumanSurfaceContext,
    prepared: IAutoMovieHumanBodyApertures.IPrepared,
    span: IAutoMovieHumanApertureSpan.ISpan,
    events: readonly IAutoMovieHumanBranchEvent[],
  ): IAutoMovieResult<IAutoMovieHumanConstructionPath[], IAutoMovieGeometryError, null> {
    return humanBodySurfaceOpeningOpen(context, prepared, span, events);
  }
}
