import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageTwoHandedSwordPropArchetype } from "../internal/stage-prop-geometry/createStageTwoHandedSwordPropArchetype";
import { type AutoMovieArchetypeStageBladeProp } from "./AutoMovieArchetypeStageBladeProp";

/** Public operations for Auto Movie Archetype Stage Two Handed Sword Prop. */
export namespace AutoMovieArchetypeStageTwoHandedSwordProp {
  /**
   * Padded two-handed sword silhouette.
   *
   * A long padded silhouette with a visible crossguard and a two-hand grip
   * extending along +Y from the model origin.
   *
   * @param params The scene identity and optional display length in metres.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageTwoHandedSwordProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageTwoHandedSwordProp.Affordance,
    AutoMovieArchetypeStageTwoHandedSwordProp.Dimension
  > {
    return createStageTwoHandedSwordPropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length";

  /**
   * The stage blades' shared affordance ids, documented on
   * `AutoMovieArchetypeStageBladeProp.Affordance`. This producer builds the
   * `grip`, held in two hands, and the `point`; it declares no `edge`.
   */
  export type Affordance = AutoMovieArchetypeStageBladeProp.Affordance;

  /** The model's scene id and an override of the prop's length, metres. */
  export type IParams = Pick<
    AutoMovieArchetypeStageBladeProp.IParams,
    "id" | "length"
  >;
}
