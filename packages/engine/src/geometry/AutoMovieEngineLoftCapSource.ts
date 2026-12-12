import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftCapSource,
  IAutoMovieLoftChain,
  IAutoMovieResult,
  IAutoMovieViewPart,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftCapSource";

/** Explicit ownership of original cap intervals beyond principal positive rows. */
export namespace AutoMovieEngineLoftCapSource {
  /** Retain original cap ownership after all principal-row preparation. */
  export function retain(
    chain: IAutoMovieLoftChain,
    axis: IAutoMovieViewPart["axis"],
  ): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> {
    return implementation.retain(chain, axis);
  }

  /** Owned station interval, including only validated surviving original caps. */
  export function bounds(chain: IAutoMovieLoftChain): [number, number] {
    return implementation.bounds(chain);
  }

  /** Actual cap owner outside the principal rows, or null on ordinary rows. */
  export function at(
    chain: IAutoMovieLoftChain,
    station: number,
  ): IAutoMovieLoftCapSource.ISource | null {
    return implementation.at(chain, station);
  }
}
