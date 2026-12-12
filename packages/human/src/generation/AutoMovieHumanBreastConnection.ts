import type {
  IAutoMovieHumanBreastConnection,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBreastConnectionCreate } from "../internal/chest/breast-connection/humanBreastConnectionCreate";

/**
 * Derive a breast's internal AP root from actual whole-parent local chords,
 * preserving its separate footprint and public apex.
 */
export namespace AutoMovieHumanBreastConnection {
  /**
   * Find a common interior root plane using the parent source at every tested
   * footprint phase, with bounded refinement.
   */
  export function create(
    input: IAutoMovieHumanBreastConnection.IInput,
  ): IAutoMovieResult<IAutoMovieHumanBreastConnection.IConnection, IAutoMovieGeometryError, null> {
    return humanBreastConnectionCreate(input);
  }
}
