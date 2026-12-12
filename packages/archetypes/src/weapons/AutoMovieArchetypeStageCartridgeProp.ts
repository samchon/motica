import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageCartridgePropArchetype } from "../internal/stage-prop-geometry/createStageCartridgePropArchetype";
import { type AutoMovieArchetypeProjectile } from "./AutoMovieArchetypeProjectile";

/** Public operations for Auto Movie Archetype Stage Cartridge Prop. */
export namespace AutoMovieArchetypeStageCartridgeProp {
  /**
   * Paper cylinder stage silhouette.
   *
   * A display cylinder with a precision hand contact at mid-height and an end
   * mark along +Y.
   *
   * @param params The scene id and this digital form's catalogue or sizing
   *   options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageCartridgeProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageCartridgeProp.Affordance,
    AutoMovieArchetypeStageCartridgeProp.Dimension
  > {
    return createStageCartridgePropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "length" | "mass";

  /**
   * The projectiles' shared affordance ids, documented on
   * `AutoMovieArchetypeProjectile.Affordance`. This producer builds `grip` and
   * `end`.
   */
  export type Affordance = AutoMovieArchetypeProjectile.Affordance;

  /** The model's scene id and overrides of the diameter, length and mass. */
  export type IParams = Pick<
    AutoMovieArchetypeProjectile.IParams,
    "id" | "diameter" | "length" | "mass"
  >;
}
