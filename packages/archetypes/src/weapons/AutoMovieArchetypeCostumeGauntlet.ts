

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCostumeGauntletArchetype } from "../internal/costume-fittings/createCostumeGauntletArchetype";
import { type AutoMovieArchetypeArmour } from "./AutoMovieArchetypeArmour";

/** Public operations for Auto Movie Archetype Costume Gauntlet. */
export namespace AutoMovieArchetypeCostumeGauntlet {
  /**
   * Worn gauntlet costume.
   *
   * A segmented costume piece registered to the chosen hand through its wear
   * frame: a cuff at the wrist end, `+Y`, the back of the hand, mitten fingers
   * down to their tip and a thumb on the `+Z` side. Its fingers and its thumb
   * are each also their own model (`AutoMovieArchetypeArmour.IRecord`), worn on
   * their own bones so they close with the hand.
   *
   * @param params The scene id and optional measurements and model choice of
   *   this costume.
   * @param seed Resolves omitted settings.
   * @returns The fitted model or all input findings for the selected profile.
   */
  export function create(
    params: AutoMovieArchetypeCostumeGauntlet.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCostumeGauntlet.Affordance,
    AutoMovieArchetypeCostumeGauntlet.Dimension
  > {
    return createCostumeGauntletArchetype(params, seed);
  }

  /**
   * The catalogued gauntlets, each the Metropolitan Museum object of that id:
   * `met23255`, `met23256` and `met23199`.
   */
  export type Model = "met23255" | "met23256" | "met23199";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "thickness" | "width";

  /**
   * The affordance id `wear`: the centre of the hand the gauntlet covers, an
   * unrotated socket at the model's origin with `+Y` along the hand, where the
   * piece rides the chosen hand's bone.
   */
  export type Affordance = "wear";

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeArmour.IParams,
    "id" | "thickness" | "measure"
  > {
    /** A model from this form's catalogue. */
    model?: Model;
  }
}
