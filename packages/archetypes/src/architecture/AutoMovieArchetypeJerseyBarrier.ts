import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { JERSEY_BARRIER_LOWER_FACE } from "../internal/street-fixtures/JERSEY_BARRIER_LOWER_FACE";
import { createJerseyBarrierArchetype } from "../internal/street-fixtures/createJerseyBarrierArchetype";

/** Public operations for Auto Movie Archetype Jersey Barrier. */
export namespace AutoMovieArchetypeJerseyBarrier {
  /**
   * A concrete road barrier with its base, upper face and front edge retained
   * for crossing checks.
   *
   * The documented section fixes the high top and projected footprint. The
   * barrier keeps the three-box approximation of the original sloped section.
   * The object stands on Y = 0 and is approached from +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeJerseyBarrier.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeJerseyBarrier.Affordance,
    AutoMovieArchetypeJerseyBarrier.Dimension
  > {
    return createJerseyBarrierArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `top`: the narrow top face at `height`, centred over the base, an unrotated
   *   surface frame with `+Y` up where a foot steps or a hand rests; it is the
   *   barrier's `length` along `X` and the top's width (`top`) along `Z`.
   * - `edge`: the top's front edge on `+Z`, the side the barrier is approached
   *   from, a ledge the barrier's `length` long with `+Y` up and `+X` along
   *   it.
   */
  export type Affordance = "edge" | "top";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension =
    | "curb"
    | "height"
    | "length"
    | "lowerFace"
    | "massPerMetre"
    | "top"
    | "width";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }

  /** Lower-face slope above the ground, degrees, per FHWA-RD-89-036 Figure 1. */
  export const LOWER_FACE: number = JERSEY_BARRIER_LOWER_FACE;
}
