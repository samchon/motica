

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCostumeMailArchetype } from "../internal/costume-fittings/createCostumeMailArchetype";
import { type AutoMovieArchetypeArmour } from "./AutoMovieArchetypeArmour";

/** Public operations for Auto Movie Archetype Costume Mail. */
export namespace AutoMovieArchetypeCostumeMail {
  /**
   * Worn mail costume.
   *
   * A torso-mounted costume shirt with a cavity, arm openings and existing wear
   * frame; it covers the torso only, since one rigid shell on the chest cannot
   * move sleeves with the arms.
   *
   * @param params The scene id and optional measurements and model choice of
   *   this costume.
   * @param seed Resolves omitted settings.
   * @returns The fitted model or all input findings for the selected profile.
   */
  export function create(
    params: AutoMovieArchetypeCostumeMail.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCostumeMail.Affordance,
    AutoMovieArchetypeCostumeMail.Dimension
  > {
    return createCostumeMailArchetype(params, seed);
  }

  /**
   * The catalogued mail shirts, each the Metropolitan Museum object of that id:
   * `met34324`, `met22415`, `met633538` and `met27635`.
   */
  export type Model = "met34324" | "met22415" | "met633538" | "met27635";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /**
   * The affordance id `wear`: the centre of the torso the mail shirt covers, an
   * unrotated socket at the model's origin with `+Y` up the torso, where the
   * piece rides the torso's bone.
   */
  export type Affordance = "wear";

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeArmour.IParams,
    "id" | "measure"
  > {
    /** A model from this form's catalogue. */
    model?: Model;
  }
}
