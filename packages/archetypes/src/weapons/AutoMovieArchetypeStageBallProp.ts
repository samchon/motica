import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageBallPropArchetype } from "../internal/stage-prop-geometry/createStageBallPropArchetype";
import { type AutoMovieArchetypeProjectile } from "./AutoMovieArchetypeProjectile";

/** Public operations for Auto Movie Archetype Stage Ball Prop. */
export namespace AutoMovieArchetypeStageBallProp {
  /**
   * Small round display token.
   *
   * A sphere resting on the floor below a single precision handle at its
   * centre.
   *
   * @param params The scene id and this digital form's catalogue or sizing
   *   options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageBallProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageBallProp.Affordance,
    AutoMovieArchetypeStageBallProp.Dimension
  > {
    return createStageBallPropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "mass";

  /**
   * The projectiles' shared affordance ids, documented on
   * `AutoMovieArchetypeProjectile.Affordance`. This producer builds only the
   * `body`.
   */
  export type Affordance = AutoMovieArchetypeProjectile.Affordance;

  /** The model's scene id and overrides of the ball's diameter and mass. */
  export type IParams = Pick<
    AutoMovieArchetypeProjectile.IParams,
    "id" | "diameter" | "mass"
  >;
}
