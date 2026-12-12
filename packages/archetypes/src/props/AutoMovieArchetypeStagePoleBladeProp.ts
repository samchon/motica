import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { STAGE_POLE_BLADE_PROP_KINDS } from "../internal/stage-prop-geometry/STAGE_POLE_BLADE_PROP_KINDS";
import { createStagePoleBladePropArchetype } from "../internal/stage-prop-geometry/createStagePoleBladePropArchetype";
import { type AutoMovieArchetypeStageWeaponProp } from "./AutoMovieArchetypeStageWeaponProp";

/** Public operations for Auto Movie Archetype Stage Pole Blade Prop. */
export namespace AutoMovieArchetypeStagePoleBladeProp {
  /**
   * Padded pole-blade silhouette.
   *
   * Independent stage profiles share a shaft, two actor grip marks and visible
   * outline marks: the `tip`, the main `edge`, the `rear` back of that edge
   * cell, and the side blade's `side-edge`. The form stands along +Y from its
   * origin.
   *
   * @param params The scene identity and optional total display height in
   *   metres, with a choice of profile.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStagePoleBladeProp.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStagePoleBladeProp.Affordance,
    AutoMovieArchetypeStagePoleBladeProp.Dimension
  > {
    return createStagePoleBladePropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "height";

  /**
   * The stage weapon props' shared affordance ids, documented on
   * `AutoMovieArchetypeStageWeaponProp.Affordance`. This producer builds
   * `grip`, `grip-lower`, `grip-upper`, `shaft`, `tip`, `edge` and `rear`, and
   * `side-edge` on the side blade only.
   */
  export type Affordance = AutoMovieArchetypeStageWeaponProp.Affordance;

  /** Accepted profiles sharing this producer's geometry and actor contacts. */
  export const KINDS = STAGE_POLE_BLADE_PROP_KINDS;

  /** The selected profile within this form. */
  export type Kind =
    | "longBlade"
    | "crescentBlade"
    | "sideBlade"
    | "serpentBlade";

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeStageWeaponProp.IParams,
    "id" | "height"
  > {
    /** The profile with the required outline. */
    kind: Kind;
  }
}
