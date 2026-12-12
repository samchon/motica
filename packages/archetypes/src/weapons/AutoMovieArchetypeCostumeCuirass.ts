

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCostumeCuirassArchetype } from "../internal/costume-fittings/createCostumeCuirassArchetype";
import { type AutoMovieArchetypeArmour } from "./AutoMovieArchetypeArmour";

/** Public operations for Auto Movie Archetype Costume Cuirass. */
export namespace AutoMovieArchetypeCostumeCuirass {
  /**
   * Worn cuirass costume.
   *
   * A chest-mounted display shell with a body-fit cavity and a distinct wear
   * frame.
   *
   * @param params The scene id and optional measurements and model choice of
   *   this costume.
   * @param seed Resolves omitted settings.
   * @returns The fitted model or all input findings for the selected profile.
   */
  export function create(
    params: AutoMovieArchetypeCostumeCuirass.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCostumeCuirass.Affordance,
    AutoMovieArchetypeCostumeCuirass.Dimension
  > {
    return createCostumeCuirassArchetype(params, seed);
  }

  /**
   * The catalogued cuirasses, each the Metropolitan Museum object of that id:
   * `met22359` and `met23084`.
   */
  export type Model = "met22359" | "met23084";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "thickness" | "width";

  /**
   * The affordance id `wear`: the centre of the torso the cuirass covers, an
   * unrotated socket at the model's origin with `+Y` up the torso, where the
   * piece rides the torso's bone.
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
