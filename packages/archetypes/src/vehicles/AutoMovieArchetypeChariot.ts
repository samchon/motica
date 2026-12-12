import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createChariotArchetype } from "../internal/wheeled-carriages/createChariotArchetype";
import type { AutoMovieArchetypeCart } from "./AutoMovieArchetypeCart";

/** Canonical producer and authoring contract for Chariot. */
export namespace AutoMovieArchetypeChariot {
  /**
   * Two-wheeled standing chariot.
   *
   * The pole coupling leads along +Z from the axle. The platform and rail
   * support standing performers.
   *
   * @param params The scene identity and the dimensions and catalogue choices
   *   this carrier admits.
   * @param seed Resolves omitted settings.
   * @returns The digital model and its contacts, or the independent findings
   *   for the selected catalogue profile.
   */
  export function create(
    params: AutoMovieArchetypeChariot.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeChariot.Affordance,
    AutoMovieArchetypeChariot.Dimension
  > {
    return createChariotArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "floorDepth"
    | "floorWidth"
    | "mass"
    | "poleLength"
    | "railHeight"
    | "track"
    | "wheelDiameter"
    | "withersHeight";

  /**
   * The carts' shared affordance ids, documented on
   * `AutoMovieArchetypeCart.Affordance`. This producer builds `coupling`,
   * `floor`, `rim`, `leftSpin` and `rightSpin`.
   */
  export type Affordance = AutoMovieArchetypeCart.Affordance;

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeCart.IParams,
    | "id"
    | "wheelDiameter"
    | "track"
    | "floorWidth"
    | "floorDepth"
    | "railHeight"
    | "poleLength"
    | "withersHeight"
    | "mass"
  > {
    /** A model from this form's catalogue. */
    model?:
      | "carter120"
      | "carter121"
      | "carter122"
      | "carter161"
      | "carter332"
      | "carter333";
  }
}
