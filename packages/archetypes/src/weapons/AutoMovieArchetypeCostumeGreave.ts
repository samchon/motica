

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCostumeGreaveArchetype } from "../internal/costume-fittings/createCostumeGreaveArchetype";
import { type AutoMovieArchetypeArmour } from "./AutoMovieArchetypeArmour";

/** Public operations for Auto Movie Archetype Costume Greave. */
export namespace AutoMovieArchetypeCostumeGreave {
  /**
   * Worn lower-leg costume.
   *
   * A hollow costume shell registered to a lower-leg segment by the wear frame.
   *
   * @param params The scene id and optional measurements and model choice of
   *   this costume.
   * @param seed Resolves omitted settings.
   * @returns The fitted model or all input findings for the selected profile.
   */
  export function create(
    params: AutoMovieArchetypeCostumeGreave.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCostumeGreave.Affordance,
    AutoMovieArchetypeCostumeGreave.Dimension
  > {
    return createCostumeGreaveArchetype(params, seed);
  }

  /**
   * The catalogued greaves, each the Metropolitan Museum object of that id:
   * `met22970` and `met22276`.
   */
  export type Model = "met22970" | "met22276";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "thickness" | "width";

  /**
   * The affordance id `wear`: the centre of the lower leg the greave covers, an
   * unrotated socket at the model's origin with `+Y` up the shin, where the
   * piece rides the lower leg's bone.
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
