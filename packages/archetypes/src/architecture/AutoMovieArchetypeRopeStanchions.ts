import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createRopeStanchionsArchetype } from "../internal/mounted-fixtures/createRopeStanchionsArchetype";
import { ROPE_STANCHIONS_BASE_THICKNESS } from "../internal/street-fixtures/ROPE_STANCHIONS_BASE_THICKNESS";

/** Public operations for Auto Movie Archetype Rope Stanchions. */
export namespace AutoMovieArchetypeRopeStanchions {
  /**
   * Two freestanding stanchions with grip frames on their shafts and the rope
   * between them.
   *
   * The measured dimensions set the foot clearance and positions of the three
   * bar contacts. The rope stays straight as in the saved design. The object
   * stands on Y = 0 and is approached from +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeRopeStanchions.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRopeStanchions.Affordance,
    AutoMovieArchetypeRopeStanchions.Dimension
  > {
    return createRopeStanchionsArchetype(params, seed);
  }

  /**
   * The affordance ids. Both posts and the rope stand over the bases' middle,
   * and any turn about each bar is the same grasp:
   *
   * - `leftPost`, `rightPost`: the posts on `+X` and `-X`, `length` apart, each a
   *   bar a hand grips in a power grip round the post's diameter (`post`) over
   *   its whole `height`. Each frame sits on the post's axis halfway up, with
   *   `+X` up the post and `+Y` along `+Z`.
   * - `rope`: the rope between the posts, hung straight with its top at the
   *   posts' `height`, a bar a hand grips round its `ropeDiameter` or lifts to
   *   pass. It runs `length` less one post, framed at its middle with `+Y` up
   *   and `+X` along the rope.
   */
  export type Affordance = "leftPost" | "rightPost" | "rope";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension =
    | "base"
    | "height"
    | "length"
    | "mass"
    | "post"
    | "ropeDiameter";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }

  /** The estimated round base thickness, metres. */
  export const BASE_THICKNESS: number = ROPE_STANCHIONS_BASE_THICKNESS;
}
