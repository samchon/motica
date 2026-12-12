import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageRoundPropArchetype } from "../internal/stage-prop-geometry/createStageRoundPropArchetype";
import { type AutoMovieArchetypeProjectile } from "./AutoMovieArchetypeProjectile";

/** Public operations for Auto Movie Archetype Stage Round Prop. */
export namespace AutoMovieArchetypeStageRoundProp {
  /**
   * Heavy round display silhouette.
   *
   * A round, floor-supported stage form with its model-space two-hand contact
   * at the centre.
   *
   * @param params The scene id and this digital form's catalogue or sizing
   *   options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageRoundProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageRoundProp.Affordance,
    AutoMovieArchetypeStageRoundProp.Dimension
  > {
    return createStageRoundPropArchetype(params, seed);
  }

  /**
   * The read round shot: `sixPounder`, the 6-pdr. field gun's, the default, and
   * `twelvePounder`, the 12-pdr. field gun's.
   */
  export type Model = "sixPounder" | "twelvePounder";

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

  /** The model identity and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeProjectile.IParams,
    "id"
  > {
    /** A model from this form's catalogue. */
    model?: Model;
  }
}
