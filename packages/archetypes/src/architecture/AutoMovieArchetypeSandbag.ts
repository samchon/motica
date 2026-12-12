import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createSandbagArchetype } from "../internal/mounted-fixtures/createSandbagArchetype";

/** Public operations for Auto Movie Archetype Sandbag. */
export namespace AutoMovieArchetypeSandbag {
  /**
   * A filled sandbag with a low crossing surface and a grasp at each end.
   *
   * The laid bag's nominal section defines the crossing rise and depth; end
   * grasps keep their own centres. The object stands on Y = 0 and is approached
   * from +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSandbag.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSandbag.Affordance,
    AutoMovieArchetypeSandbag.Dimension
  > {
    return createSandbagArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `top`: the laid bag's upper face at its centre, `height` above the ground,
   *   an unrotated surface frame with `+Y` up; it is the bag's `length` along
   *   `X` and its `width` along `Z`.
   * - `edge`: the top's front edge on `+Z`, the side the bag is approached from,
   *   a ledge the bag's `length` long with `+Y` up and `+X` along it.
   * - `leftEnd`, `rightEnd`: the top edges of the bag's ends on `+X` and `-X`,
   *   handles a hand on each end grips in a power grip to lift the bag. Each is
   *   the bag's `width` long, framed at the edge's middle with `+Y` up and `+X`
   *   along `+Z`; the grasp exists at one turn only.
   */
  export type Affordance = "edge" | "leftEnd" | "rightEnd" | "top";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension = "height" | "length" | "mass" | "width";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
