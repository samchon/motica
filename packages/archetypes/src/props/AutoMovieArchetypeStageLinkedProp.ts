import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageLinkedPropArchetype } from "../internal/stage-prop-geometry/createStageLinkedPropArchetype";
import { type AutoMovieArchetypeStageWeaponProp } from "./AutoMovieArchetypeStageWeaponProp";

/** Public operations for Auto Movie Archetype Stage Linked Prop. */
export namespace AutoMovieArchetypeStageLinkedProp {
  /**
   * Padded linked stage ornament.
   *
   * A shaft and visibly jointed distal ornament with a grip, hinge, and
   * following end mark.
   *
   * @param params The scene identity and optional total display height in
   *   metres.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageLinkedProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageLinkedProp.Affordance,
    AutoMovieArchetypeStageLinkedProp.Dimension
  > {
    return createStageLinkedPropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "height";

  /**
   * The stage weapon props' shared affordance ids, documented on
   * `AutoMovieArchetypeStageWeaponProp.Affordance`. This producer builds `grip`
   * on the shaft, the `link` hinge at the shaft's top and the ornament's
   * `end`.
   */
  export type Affordance = AutoMovieArchetypeStageWeaponProp.Affordance;

  /** The model's scene id and an override of the prop's height, metres. */
  export type IParams = Pick<
    AutoMovieArchetypeStageWeaponProp.IParams,
    "id" | "height"
  >;
}
