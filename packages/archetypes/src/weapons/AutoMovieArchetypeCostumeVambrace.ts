

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCostumeVambraceArchetype } from "../internal/costume-fittings/createCostumeVambraceArchetype";
import { type AutoMovieArchetypeArmour } from "./AutoMovieArchetypeArmour";

/** Public operations for Auto Movie Archetype Costume Vambrace. */
export namespace AutoMovieArchetypeCostumeVambrace {
  /**
   * Worn forearm costume.
   *
   * A hollow costume shell registered to a lower-arm segment by the wear frame.
   *
   * @param params The scene id and optional measurements and model choice of
   *   this costume.
   * @param seed Resolves omitted settings.
   * @returns The fitted model or all input findings for the selected profile.
   */
  export function create(
    params: AutoMovieArchetypeCostumeVambrace.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCostumeVambrace.Affordance,
    AutoMovieArchetypeCostumeVambrace.Dimension
  > {
    return createCostumeVambraceArchetype(params, seed);
  }

  /**
   * The catalogued vambraces, each the Metropolitan Museum object of that id:
   * `met24896` and `met35850`.
   */
  export type Model = "met24896" | "met35850";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "thickness" | "width";

  /**
   * The affordance id `wear`: the centre of the forearm the vambrace covers, an
   * unrotated socket at the model's origin with `+Y` up the forearm, where the
   * piece rides the forearm's bone.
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
