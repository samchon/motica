import type {
  IAutoMovieConstructionOutlineParameter,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/curve/engineViewParameter";

/**
 * Source parameter arithmetic shared by radial outlines and nonzero
 * world-coordinate curves.
 */
export namespace AutoMovieEngineViewParameter {
  /**
   * Copy a root or angle map with finite endpoints in kernel millimetres. An
   * angle map also requires a positive representable span. Undefined keeps the
   * station identity, and an invalid map returns its diagnostic.
   */
  export function prepare(
    parameter: IAutoMovieConstructionOutlineParameter | undefined,
  ): IAutoMovieResult<IAutoMovieConstructionOutlineParameter | undefined, IAutoMovieGeometryError, null> {
    return implementation.prepare(parameter);
  }

  /**
   * Map a station; a station outside the domain by at most
   * {@link AutoMovieEngineConstructionRelativeTolerance} of its span (of the
   * root coordinate magnitude for a root map) reads as its endpoint.
   *
   * @throws Error for a farther station; {@link contains} is the domain test.
   */
  export function at(
    parameter: IAutoMovieConstructionOutlineParameter | undefined,
    station: number,
  ): number {
    return implementation.at(parameter, station);
  }

  /**
   * Whether a station lies in the parameter's domain, an endpoint's tolerance
   * included (`at`): the root map's square root and the angle map's arcsine
   * read only there.
   */
  export function contains(
    parameter: IAutoMovieConstructionOutlineParameter | undefined,
    station: number,
  ): boolean {
    return implementation.contains(parameter, station);
  }

  /**
   * Whether `jet`'s quotients are representable at a station: near a pole or a
   * parameter endpoint the root and power underflow so far that dividing by
   * them would overflow binary64.
   */
  export function jetRepresentable(
    parameter: IAutoMovieConstructionOutlineParameter | undefined,
    station: number,
  ): boolean {
    return implementation.jetRepresentable(parameter, station);
  }

  /** Invert an admitted in-span source parameter. */
  export function station(
    parameter: IAutoMovieConstructionOutlineParameter | undefined,
    x: number,
  ): number {
    return implementation.station(parameter, x);
  }

  /**
   * First/second parameter derivatives in station, absent at a singular
   * parameter endpoint.
   */
  export function jet(
    parameter: IAutoMovieConstructionOutlineParameter | undefined,
    station: number,
  ): [number, number] | null {
    return implementation.jet(parameter, station);
  }

  /**
   * First two derivatives of station in the selected coordinate, including its
   * finite pole limit; absent outside the square roots' domain.
   */
  export function inverseJet(
    parameter: IAutoMovieConstructionOutlineParameter | undefined,
    station: number,
  ): [number, number] | null {
    return implementation.inverseJet(parameter, station);
  }

  /**
   * Derivatives of one source coordinate in another coordinate at the same
   * station; absent outside either map's domain or where a quotient or a
   * product of the chain rule would leave binary64.
   */
  export function transferJet(
    source: IAutoMovieConstructionOutlineParameter | undefined,
    target: IAutoMovieConstructionOutlineParameter | undefined,
    station: number,
  ): [number, number] | null {
    return implementation.transferJet(source, target, station);
  }
}
