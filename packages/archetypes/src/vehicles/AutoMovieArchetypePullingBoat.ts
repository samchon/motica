import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createPullingBoatArchetype } from "../internal/watercraft-geometry/createPullingBoatArchetype";
import { AutoMovieArchetypeBoat } from "./AutoMovieArchetypeBoat";

/** Public operations for Auto Movie Archetype Pulling Boat. */
export namespace AutoMovieArchetypePullingBoat {
  /**
   * Pulling boat.
   *
   * A launch hull with five fixed thwarts facing aft. The waterline origin and
   * bow along +Z define its boarding and crew frame.
   *
   * @param params The scene identity and this hull's accepted dimensions and
   *   catalogue choices.
   * @param seed Resolves omitted settings.
   * @returns The pulling boat and its authored contacts, or the independent findings.
   */
  export function create(
    params: AutoMovieArchetypePullingBoat.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePullingBoat.Affordance,
    AutoMovieArchetypePullingBoat.Dimension
  > {
    return createPullingBoatArchetype(params, seed);
  }

  /**
   * The boat construction's dimension set, which the rowing ride reads. This
   * producer records beam, depth, length, mass.
   */
  export type Dimension = AutoMovieArchetypeBoat.Dimension;

  /**
   * The boats' shared affordance ids, documented on
   * `AutoMovieArchetypeBoat.Affordance`. This producer builds `bow`, `stern`,
   * `floor`, `gunwale` and the five thwarts `thwart0` to `thwart4`.
   */
  export type Affordance = AutoMovieArchetypeBoat.Affordance;

  /** The model's scene id and overrides of the length, beam, depth and mass. */
  export type IParams = Pick<
    AutoMovieArchetypeBoat.IParams,
    "id" | "length" | "beam" | "depth" | "mass"
  >;
}
