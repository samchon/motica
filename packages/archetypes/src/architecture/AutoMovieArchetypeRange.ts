import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createRangeArchetype } from "../internal/cabinet-and-appliance/createRangeArchetype";

/** Public operations for Auto Movie Archetype Range. */
export namespace AutoMovieArchetypeRange {
  /**
   * A freestanding range with a cooktop and four pan landing surfaces.
   *
   * The hob carries the four load surfaces; the visible oven door and knobs
   * carry no motion contacts. The fixture is centred on X, with its back at Z =
   * 0 and its front towards +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeRange.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRange.Affordance,
    AutoMovieArchetypeRange.Dimension
  > {
    return createRangeArchetype(params, seed);
  }

  /**
   * The affordance ids, each an unrotated stack-top with `+Y` up at the hob's
   * `height`, where a pan is set. The range faces `+Z` with its back at `Z =
   * 0`:
   *
   * - `top`: the whole hob at its centre, its footprint the `width` by the body
   *   behind the oven door.
   * - `zone1` to `zone4`: the cooking zones at the centres of the hob's quarters,
   *   their footprints squares of the zones' diameters, 145, 145, 180 and 210
   *   mm: `zone1` front left (`-X`), `zone2` front right (`+X`), `zone3` back
   *   left and `zone4` back right, as a cook facing the range sees them.
   */
  export type Affordance = "top" | `zone${number}`;

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
