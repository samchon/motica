import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { STAGE_HAND_BOW_PROP_KINDS } from "../internal/stage-prop-geometry/STAGE_HAND_BOW_PROP_KINDS";
import { createStageHandBowPropArchetype } from "../internal/stage-prop-geometry/createStageHandBowPropArchetype";
import { AutoMovieArchetypeBow } from "./AutoMovieArchetypeBow";

/** Public operations for Auto Movie Archetype Stage Hand Bow Prop. */
export namespace AutoMovieArchetypeStageHandBowProp {
  /**
   * Hand-held bow silhouette for screen staging.
   *
   * The profile keeps its existing actor handle, resting seat and animated soft
   * display curve.
   *
   * @param params An inert display model, its silhouette dimensions, and the
   *   scene id.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageHandBowProp.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageHandBowProp.Affordance,
    AutoMovieArchetypeStageHandBowProp.Dimension
  > {
    return createStageHandBowPropArchetype(params, seed);
  }

  /**
   * The read bows by kind: a longbow's `s1`, `s2` and `s3`, the Mary Rose bow
   * X1-3's approximations S1, S2 and S3; a recurve's `hoyt68` and `hoyt70`,
   * Hoyt's 68 and 70 in recurves on a 25 in Grand Prix riser; a horse bow's
   * `warrior` and `zenith`, the Freddie Warrior and Zenith bows.
   */
  export type Model =
    | "s1"
    | "s2"
    | "s3"
    | "hoyt68"
    | "hoyt70"
    | "warrior"
    | "zenith";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "brace"
    | "depth"
    | "draw"
    | "length"
    | "mass"
    | "nockHeight";

  /**
   * The bows' shared affordance ids, documented on
   * `AutoMovieArchetypeBow.Affordance`. This producer builds `grip`, `string`,
   * `nock`, `rest`, `upperLimb` and `lowerLimb`.
   */
  export type Affordance = AutoMovieArchetypeBow.Affordance;

  /** Accepted profiles sharing this producer's geometry and actor contacts. */
  export const KINDS = STAGE_HAND_BOW_PROP_KINDS;

  /** The selected profile within this form. */
  export type Kind = "longbow" | "recurve" | "horseBow";

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeBow.IParams,
    "id" | "length" | "depth" | "brace" | "nockHeight" | "mass" | "draw"
  > {
    /** The profile with the required outline. */
    kind: Kind;
    /** A model from this form's catalogue. */
    model?: Model;
    /** The draw-weight catalogue choice, available on the horse-bow silhouette. */
    weight?: AutoMovieArchetypeBow.Weight;
  }
}
