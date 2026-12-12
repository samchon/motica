import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createLampPostArchetype } from "../internal/street-fixtures/createLampPostArchetype";

/** Public operations for Auto Movie Archetype Lamp Post. */
export namespace AutoMovieArchetypeLampPost {
  /**
   * A lamp post with a ground base, upright grip and post-top luminaire.
   *
   * The mounting height and base and luminaire dimensions locate the grip on
   * the shaft. The lowest point of the fixture stands on Y = 0.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeLampPost.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLampPost.Affordance,
    AutoMovieArchetypeLampPost.Dimension
  > {
    return createLampPostArchetype(params, seed);
  }

  /**
   * The affordance id `post`: the shaft from the top of its base (`baseHeight`)
   * to the luminaire (`height`), a bar a hand grips in a power grip round the
   * shaft's `diameter`, or a person leans on. Its frame sits on the axis
   * halfway up that run, with `+X` up the shaft and `+Y` along `+Z`; any turn
   * about the shaft is the same grasp.
   */
  export type Affordance = "post";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension =
    | "base"
    | "baseHeight"
    | "diameter"
    | "head"
    | "headHeight"
    | "height"
    | "mass";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
