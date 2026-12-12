import type {
  IAutoMovieViewCurves,
  IAutoMovieViewPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/curve/engineViewCurves";

/**
 * The four original view edges, evaluated independently of section/fullness
 * admission and of final coefficient interpolation.
 *
 * A world point uses the supplied axis's actual `at(station)` frame, not the
 * natural spline of frames stored on emitted layers. Scalar station jets
 * therefore describe the source outline only; this API does not claim world
 * derivatives without an axis jet contract. A zero outline at a pole reads the
 * axis origin even when the loft emits no section there. Malformed outlines
 * remain named diagnostics while the other source curves survive.
 */
export namespace AutoMovieEngineViewCurves {
  /**
   * Prepare all original edges without reading the fullness owner or emitting a
   * section.
   */
  export function create(
    part: IAutoMovieViewPart,
  ): IAutoMovieViewCurves.IResult {
    return implementation.create(part);
  }

  /**
   * Locate one source edge; invalid input stays an explicit failure and is
   * never connected across by this owner.
   */
  export function at(
    curve: IAutoMovieViewCurves.ICurve,
    axis: IAutoMovieViewPart["axis"],
    station: number,
  ): IAutoMovieResult<IAutoMovieViewCurves.IReading, IAutoMovieGeometryError, null> {
    return implementation.at(curve, axis, station);
  }
}
