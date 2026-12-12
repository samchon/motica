import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageStonePropArchetype } from "../internal/stage-prop-geometry/createStageStonePropArchetype";
import { type AutoMovieArchetypeProjectile } from "./AutoMovieArchetypeProjectile";

/** Public operations for Auto Movie Archetype Stage Stone Prop. */
export namespace AutoMovieArchetypeStageStoneProp {
  /**
   * Stage stone silhouette.
   *
   * A stone-like digital sphere with the authored one-hand contact above the
   * support plane.
   *
   * @param params The scene id and this digital form's catalogue or sizing
   *   options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageStoneProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageStoneProp.Affordance,
    AutoMovieArchetypeStageStoneProp.Dimension
  > {
    return createStageStonePropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "gravity" | "mass";

  /**
   * The projectiles' shared affordance ids, documented on
   * `AutoMovieArchetypeProjectile.Affordance`. This producer builds only the
   * `body`.
   */
  export type Affordance = AutoMovieArchetypeProjectile.Affordance;

  /**
   * The model's scene id and overrides of the stone's mass and `gravity`, as
   * `AutoMovieArchetypeProjectile.IParams` documents them.
   */
  export type IParams = Pick<
    AutoMovieArchetypeProjectile.IParams,
    "id" | "mass" | "gravity"
  >;
}
