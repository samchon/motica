import type {
  IAutoMovieResult,
  IAutoMovieAxis,
  IAutoMovieLoftViewSource,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { readOriginalViewJet } from "./readOriginalViewJet";

/**
 * Bind an immutable original source and axis to a stateless world jet reader.
 */
export function prepareOriginalViewJet(
  source: IAutoMovieLoftViewSource.ISource,
  axis: IAutoMovieAxis,
): (
  station: number,
  phase: number,
) => IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> {
  return (
    station: number,
    phase: number,
  ): IAutoMovieResult<IAutoMovieSolidSurface.IJet, IAutoMovieGeometryError, null> =>
    readOriginalViewJet(source, axis, station, phase);
}
