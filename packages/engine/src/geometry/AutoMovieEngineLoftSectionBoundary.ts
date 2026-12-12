import type {
  IAutoMovieLoftSectionBoundary,
  IAutoMovieLoftViewRead,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftSectionBoundary";

/**
 * A continuation-owned native generating law on one changed station span.
 *
 * A source declaring touch offsets or quarter splits is a G1 conic chain
 * (`AutoMovieEngineViewChain`), whose phase reading is C1 with sided second
 * derivatives at its joins and whose inputs are more than these eight scalars;
 * it has no law here, and every entry refuses it by name rather than carrying
 * its four-quarter part alone.
 */
export namespace AutoMovieEngineLoftSectionBoundary {
  /** Define one changed span from actual effective native scalar endpoint2. */
  export function create(
    first: IAutoMovieLoftSectionBoundary.IEnd,
    last: IAutoMovieLoftSectionBoundary.IEnd,
  ): IAutoMovieResult<IAutoMovieLoftSectionBoundary.IBridge, IAutoMovieGeometryError, null> {
    return implementation.create(first, last);
  }

  /**
   * Read the declared full scalar field, preserving its exact original
   * endpoints.
   */
  export function read(
    bridge: IAutoMovieLoftSectionBoundary.IBridge,
    station: number,
  ): IAutoMovieResult<IAutoMovieLoftViewRead.IJets, IAutoMovieGeometryError, null> {
    return implementation.read(bridge, station);
  }

  /** Evaluate only the value of an already declared boundary law. */
  export function values(
    bridge: IAutoMovieLoftSectionBoundary.IBridge,
    station: number,
  ): IAutoMovieResult<IAutoMovieLoftViewRead.IValues, IAutoMovieGeometryError, null> {
    return implementation.values(bridge, station);
  }

  /**
   * Re-express source2 for opposite chart direction, once before native
   * preparation.
   */
  export function orient(
    inputs: IAutoMovieLoftViewRead.IJets,
    sign: 1 | -1,
  ): IAutoMovieLoftViewRead.IJets {
    return implementation.orient(inputs, sign);
  }
}
