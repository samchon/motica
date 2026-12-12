import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageHolsterArchetype } from "../internal/stage-prop-geometry/createStageHolsterArchetype";
import { type AutoMovieArchetypeHolster } from "./AutoMovieArchetypeHolster";

/** Public operations for Auto Movie Archetype Stage Holster. */
export namespace AutoMovieArchetypeStageHolster {
  /**
   * Worn belt holster silhouette.
   *
   * A separate little carrier with a raised or lowered socket and a
   * wearer-facing belt hook.
   *
   * @param params The scene id, optional display dimensions and this carrier's
   *   own fit options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageHolster.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageHolster.Affordance,
    AutoMovieArchetypeStageHolster.Dimension
  > {
    return createStageHolsterArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "mass" | "ride";

  /**
   * The carriers' shared affordance ids, documented on
   * `AutoMovieArchetypeHolster.Affordance`. This producer builds `belt` and
   * `socket`.
   */
  export type Affordance = AutoMovieArchetypeHolster.Affordance;

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeHolster.IParams,
    "id" | "depth" | "mass"
  > {
    /** A model from this form's catalogue. */
    model?: AutoMovieArchetypeHolster.Ride;
  }
}
