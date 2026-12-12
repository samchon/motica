import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createMattressArchetype } from "../internal/bed-geometry/createMattressArchetype";
import { type AutoMovieArchetypeBed } from "./AutoMovieArchetypeBed";

/** Constructs a loose mattress with a UK catalogue footprint. */
export namespace AutoMovieArchetypeMattress {
  /**
   * Build a mattress resting directly on the floor.
   *
   * @param params Optional catalogue `size`, scene ID, thickness and mass. The
   *   ID defaults to `bed`.
   * @param seed Numeric seed for an omitted catalogue size and band values.
   *   Omit it for the 0.90 by 1.90 metre single and 0.20 metre thickness.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeMattress.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeMattress.Affordance,
    AutoMovieArchetypeMattress.Dimension
  > {
    return createMattressArchetype(params, seed);
  }

  /**
   * Catalogue width and length and drawn thickness in metres, plus mass in
   * kilograms.
   */
  export type Dimension = "length" | "mass" | "thickness" | "width";

  /**
   * The affordance ids. The mattress lies on the floor with its head toward
   * `-Z`:
   *
   * - `surface`: its top, `thickness` above the floor, an unrotated surface frame
   *   at its centre, `width` along `X` by `length` along `Z`, where a sleeper
   *   lies.
   * - `leftSide`, `rightSide`: its long edges on `+X` and `-X`, seats facing
   *   outward where a person sits on the edge. Each frame sits at the edge's
   *   middle with `+Y` up; the seat runs the `length` and reaches half the
   *   `width` in.
   */
  export type Affordance = "leftSide" | "rightSide" | "surface";

  /**
   * Optional ID, UK catalogue size, fixed thickness in metres and mass in
   * kilograms.
   */
  export type IParams = Pick<
    AutoMovieArchetypeBed.IParams,
    "id" | "size" | "thickness" | "mass"
  >;
}
