import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { STAGE_SHAFT_TOKEN_KINDS } from "../internal/stage-prop-geometry/STAGE_SHAFT_TOKEN_KINDS";
import { createStageShaftTokenArchetype } from "../internal/stage-prop-geometry/createStageShaftTokenArchetype";
import { AutoMovieArchetypeProjectile } from "./AutoMovieArchetypeProjectile";

/** Public operations for Auto Movie Archetype Stage Shaft Token. */
export namespace AutoMovieArchetypeStageShaftToken {
  /**
   * Slender shaft stage token.
   *
   * The arrow and bolt silhouettes share a model-space handle, seat and tip
   * mark along the shaft.
   *
   * @param params The scene id and this digital form's catalogue or sizing
   *   options.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageShaftToken.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageShaftToken.Affordance,
    AutoMovieArchetypeStageShaftToken.Dimension
  > {
    return createStageShaftTokenArchetype(params, seed);
  }

  /**
   * The read shafts by kind: an arrow's `westminster`, the Westminster Abbey
   * arrow, and `az472`, Mary Rose arrow AZ472/19; a bolt's `nmm11461` and
   * `met33754`, NMM 11461 and Met 33754.
   */
  export type Model = "westminster" | "az472" | "nmm11461" | "met33754";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "head" | "headWidth" | "length" | "mass";

  /**
   * The projectiles' shared affordance ids, documented on
   * `AutoMovieArchetypeProjectile.Affordance`. This producer builds `shaft`,
   * `tip`, `nock` and `nockGrip`.
   */
  export type Affordance = AutoMovieArchetypeProjectile.Affordance;

  /** Accepted profiles sharing this producer's geometry and actor contacts. */
  export const KINDS = STAGE_SHAFT_TOKEN_KINDS;

  /** The selected profile within this form. */
  export type Kind = "arrow" | "bolt";

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeProjectile.IParams,
    "id" | "length" | "diameter"
  > {
    /** The profile with the required outline. */
    kind: Kind;
    /** A model from this form's catalogue. */
    model?: Model;
  }
}
