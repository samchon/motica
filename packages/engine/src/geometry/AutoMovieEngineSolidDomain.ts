import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidDomainContains } from "../internal/solid-trace/solidDomainContains";
import { solidDomainJet } from "../internal/solid-trace/solidDomainJet";

/** Pre-evaluation admission of solver trials to an actually owned chart. */
export namespace AutoMovieEngineSolidDomain {
  /**
   * Chart membership without evaluating the surface: the bounded first
   * coordinate within its domain; the second coordinate is unbounded.
   */
  export function contains(
    surface: IAutoMovieSolidSurface,
    u: number,
  ): boolean {
    return solidDomainContains(surface, u);
  }

  /** Read one admissible physical2 trial, skipping locations outside the owned chart. */
  export function jet(
    surface: IAutoMovieSolidSurface,
    u: number,
    v: number,
  ): IAutoMovieResult<IAutoMovieSolidSurface.IJet | null, IAutoMovieGeometryError, null> {
    return solidDomainJet(surface, u, v);
  }
}
