import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageQuiverArchetype } from "../internal/stage-prop-geometry/createStageQuiverArchetype";
import { type AutoMovieArchetypeHolster } from "./AutoMovieArchetypeHolster";

/** Public operations for Auto Movie Archetype Stage Quiver. */
export namespace AutoMovieArchetypeStageQuiver {
  /**
   * Worn quiver silhouette.
   *
   * The upright tube exposes a common top socket, separate display slots, a
   * belt hook and a strap hook.
   *
   * @param params The scene id, optional display dimensions and this carrier's
   *   own fit options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageQuiver.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageQuiver.Affordance,
    AutoMovieArchetypeStageQuiver.Dimension
  > {
    return createStageQuiverArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "length" | "mass";

  /**
   * The carriers' shared affordance ids, documented on
   * `AutoMovieArchetypeHolster.Affordance`. This producer builds `belt`,
   * `strap`, `socket` and the twelve slots `slot1` to `slot12`.
   */
  export type Affordance = AutoMovieArchetypeHolster.Affordance;

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeHolster.IParams,
    "id" | "length" | "diameter" | "mass"
  > {
    /**
     * Whole number of display sites within the original slot capacity.
     *
     * @multipleOf 1
     */
    slots?: number;
  }
}
