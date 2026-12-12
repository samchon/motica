import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { PLATFORM_BED_KINDS } from "../internal/bed-geometry/PLATFORM_BED_KINDS";
import { createPlatformBedArchetype } from "../internal/bed-geometry/createPlatformBedArchetype";
import { type AutoMovieArchetypeBed } from "./AutoMovieArchetypeBed";

/** Constructs raised single and double beds with a headboard. */
export namespace AutoMovieArchetypePlatformBed {
  /**
   * Build a platform bed with a mattress, base and headboard at `-Z`.
   *
   * @param params Single or double kind, optional ID and fixed dimensions in
   *   its bands. The ID defaults to `bed`.
   * @param seed Numeric seed for omitted values. Without it the mattress top is
   *   0.51 metres high.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypePlatformBed.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePlatformBed.Affordance,
    AutoMovieArchetypePlatformBed.Dimension
  > {
    return createPlatformBedArchetype(params, seed);
  }

  /**
   * The platform's size, both with a 1.90 m mattress length:
   *
   * - `single`: a mattress 0.90 m wide.
   * - `double`: a mattress 1.35 m wide.
   */
  export type Kind = "single" | "double";

  /**
   * Mattress width, length, thickness and top height in metres, and empty bed
   * mass in kilograms.
   */
  export type Dimension = "height" | "length" | "mass" | "thickness" | "width";

  /**
   * The affordance ids. The headboard stands at the `-Z` end:
   *
   * - `surface`: the mattress's top at `height`, an unrotated surface frame at
   *   its centre, `width` along `X` by `length` along `Z`, where a sleeper
   *   lies.
   * - `leftSide`, `rightSide`: the mattress's long edges on `+X` and `-X`, seats
   *   facing outward where a person sits on the bed's edge. Each frame sits at
   *   the edge's middle with `+Y` up; the seat runs the `length` and reaches
   *   half the `width` in.
   */
  export type Affordance = "leftSide" | "rightSide" | "surface";

  /** Required bed size and optional scene ID and fixed band dimensions. */
  export interface IParams extends Pick<
    AutoMovieArchetypeBed.IParams,
    "id" | "width" | "length" | "height" | "thickness" | "mass"
  > {
    /** Selects the single or double platform width and mass interval. */
    kind: Kind;
  }

  /** Platform size selectors admitted by `create`. */
  export const KINDS: readonly IParams["kind"][] = PLATFORM_BED_KINDS;
}
