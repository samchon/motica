import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageHammerPropArchetype } from "../internal/stage-prop-geometry/createStageHammerPropArchetype";
import { type AutoMovieArchetypeStageWeaponProp } from "./AutoMovieArchetypeStageWeaponProp";

/** Public operations for Auto Movie Archetype Stage Hammer Prop. */
export namespace AutoMovieArchetypeStageHammerProp {
  /**
   * Padded offset stage hammer.
   *
   * A digital asymmetrical block marks the visible face above one hand contact.
   * Display height is along +Y.
   *
   * @param params The scene identity and optional total display height in
   *   metres.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageHammerProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageHammerProp.Affordance,
    AutoMovieArchetypeStageHammerProp.Dimension
  > {
    return createStageHammerPropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "height";

  /**
   * The stage weapon props' shared affordance ids, documented on
   * `AutoMovieArchetypeStageWeaponProp.Affordance`. This producer builds `grip`
   * on the shaft and the block's striking `face`.
   */
  export type Affordance = AutoMovieArchetypeStageWeaponProp.Affordance;

  /** The model's scene id and an override of the prop's height, metres. */
  export type IParams = Pick<
    AutoMovieArchetypeStageWeaponProp.IParams,
    "id" | "height"
  >;
}
