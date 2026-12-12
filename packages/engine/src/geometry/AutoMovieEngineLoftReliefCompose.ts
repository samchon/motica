import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftRelief,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftReliefCompose";

/**
 * Shared relief addition for native originals and existing chain consumers.
 * Each operation preserves the original consumer's arithmetic order. Height,
 * shift and phase-turn evaluation remain owned by AutoMovieEngineLoftRelief.
 */
export namespace AutoMovieEngineLoftReliefCompose {
  /**
   * The position and first phase partial `phase` adds relief to in place, in
   * world millimetres and millimetres per radian.
   */
  export type IPhaseValue = Pick<IAutoMovieLoftSurfaceJet, "p" | "t">;

  /**
   * Add relief values to a fresh Point0; collapsed selects the existing pole
   * refusal.
   */
  export function point(
    p: AutoMovieVector3Tuple,
    reliefs: readonly IAutoMovieLoftRelief[],
    s: number,
    t: number,
    collapsed: boolean = false,
  ): IAutoMovieResult<null, IAutoMovieGeometryError> {
    return implementation.point(p, reliefs, s, t, collapsed);
  }

  /** Add relief value/phase data to fresh p/t vectors without station2. */
  export function phase(
    value: IPhaseValue,
    reliefs: readonly IAutoMovieLoftRelief[],
    s: number,
    t: number,
    collapsed: boolean = false,
  ): IAutoMovieResult<null, IAutoMovieGeometryError> {
    return implementation.phase(value, reliefs, s, t, collapsed);
  }

  /**
   * Add full relief physical2 to a fresh world jet in station mm and phase
   * radians.
   */
  export function jet(
    value: IAutoMovieLoftSurfaceJet,
    reliefs: readonly IAutoMovieLoftRelief[],
    s: number,
    t: number,
  ): IAutoMovieResult<null, IAutoMovieGeometryError> {
    return implementation.jet(value, reliefs, s, t);
  }
}
