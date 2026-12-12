import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftCapRead,
  IAutoMovieLoftChain,
  IAutoMovieLoftPhaseReading,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftCapRead";

/** Actual original-cap value and independently available physical2 preparation. */
export namespace AutoMovieEngineLoftCapRead {
  /** Prepare original cap world values/phase tangents, or null on regular rows. */
  export function phase(
    chain: IAutoMovieLoftChain,
    station: number,
  ): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftPhaseReading> | null, IAutoMovieGeometryError, null> {
    return implementation.phase(chain, station);
  }

  /**
   * Prepare original positive-cap local2 and actual frame2, independently of
   * Point0.
   */
  export function jet(
    chain: IAutoMovieLoftChain,
    station: number,
  ): IAutoMovieLoftCapRead.IJetResult {
    return implementation.jet(chain, station);
  }
}
