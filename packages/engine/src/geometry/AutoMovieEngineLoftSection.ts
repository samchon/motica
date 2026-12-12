import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSectionJet,
  IAutoMovieLoftSectionNative,
  IAutoMovieLoftSectionPhase,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftSection";

/** Local station plans of explicit source and continuation generating fields. */
export namespace AutoMovieEngineLoftSection {
  /**
   * Whether explicit source data requires its owning reader, before
   * preparation.
   */
  export function present(chain: IAutoMovieLoftChain): boolean {
    return implementation.present(chain);
  }

  /** Required local physical2 presence under the actual interval owners. */
  export function regular(chain: IAutoMovieLoftChain): boolean {
    return implementation.regular(chain);
  }

  /** Prepare finite values and phase derivatives, independently of physical2. */
  export function phase(
    chain: IAutoMovieLoftChain,
    station: number,
  ): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionPhase> | null, IAutoMovieGeometryError, null> {
    return implementation.phase(chain, station);
  }

  /** Prepare actual physical station2 and phase total2 of the same generator. */
  export function jet(
    chain: IAutoMovieLoftChain,
    station: number,
  ): IAutoMovieResult<IAutoMovieLoftSectionNative.Reader<IAutoMovieLoftSectionJet> | null, IAutoMovieGeometryError, null> {
    return implementation.jet(chain, station);
  }
}
