import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStagePouchArchetype } from "../internal/stage-mechanisms/createStagePouchArchetype";
import { type AutoMovieArchetypeHolster } from "./AutoMovieArchetypeHolster";

/** Public operations for Auto Movie Archetype Stage Pouch. */
export namespace AutoMovieArchetypeStagePouch {
  /**
   * Worn stage pouch.
   *
   * A costume box with a separately articulated lid, belt or strap hooks and
   * individually addressed display-token sites.
   *
   * @param params The scene id, optional display dimensions and this carrier's
   *   own fit options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStagePouch.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStagePouch.Affordance,
    AutoMovieArchetypeStagePouch.Dimension
  > {
    return createStagePouchArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "length" | "mass" | "thickness" | "width";

  /**
   * The carriers' shared affordance ids, documented on
   * `AutoMovieArchetypeHolster.Affordance`. This producer builds `belt`,
   * `strap`, `lid` and the twenty slots `slot1` to `slot20`.
   */
  export type Affordance = AutoMovieArchetypeHolster.Affordance;

  /**
   * The model's scene id, its cartridge count from 1 to the box's `SLOTS`
   * capacity, and overrides of the pouch's length, thickness, depth, width and
   * mass.
   */
  export type IParams = Pick<
    AutoMovieArchetypeHolster.IPouchParams,
    "id" | "slots" | "length" | "thickness" | "depth" | "width" | "mass"
  >;
}
