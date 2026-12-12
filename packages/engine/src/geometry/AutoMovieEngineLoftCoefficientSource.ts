import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieLoftChain,
  IAutoMovieLoftCoefficientSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftCoefficientSource";

/**
 * New principal-coefficient interpolation in the part's selected common
 * root/angle pole coordinate.
 */
export namespace AutoMovieEngineLoftCoefficientSource {
  /**
   * Prepare the capped coefficient data and carry its regular layer jets to
   * station.
   */
  export function prepare(
    chain: IAutoMovieLoftChain,
    parameter: IAutoMovieConstructionOutlineParameter,
  ): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
    return implementation.prepare(chain, parameter);
  }

  /**
   * Parameter span at a station, or null for an ordinary station-Hermite
   * boundary.
   */
  export function controls(
    chain: IAutoMovieLoftChain,
    station: number,
  ): IAutoMovieLoftCoefficientSource.IControls | null {
    return implementation.controls(chain, station);
  }

  /** Physical-station weights of one prepared coefficient span. */
  export function weights(
    controls: IAutoMovieLoftCoefficientSource.IControls,
    order: 0 | 1 | 2,
  ): number[] {
    return implementation.weights(controls, order);
  }
}
