import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createLaceUpShoeArchetype } from "../internal/wearable-geometry/createLaceUpShoeArchetype";

/** A table prop with open eyelets for a separately authored lace. */
export namespace AutoMovieArchetypeLaceUpShoe {
  /**
   * Build a shoe resting on its sole at Y=0 with its toe toward +Z. The
   * `laceLeft` and `laceRight` circular apertures sit at the upper mouths of
   * the rear eyelets. Left is +X. The shoe has three pairs of open eyelets.
   *
   * @param params The scene identity and optional footprint in metres.
   * @param seed Selects the footprint dimensions left unbound by the author.
   * @returns The shoe and its named apertures, or independent sizing findings.
   */
  export function create(
    params: IParams = {},
    seed?: number,
  ): AutoMovieArchetype.IConstruction<Affordance, Dimension> {
    return createLaceUpShoeArchetype(params, seed);
  }

  /** The two rear eyelet apertures beside the tongue. */
  export type Affordance = "laceLeft" | "laceRight";

  /** Sole footprint dimensions in metres. */
  export type Dimension = "length" | "width";

  /** Footprint dimension choices and a unique scene identity. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Unique scene prop id. */
    id?: string;
  }
}
