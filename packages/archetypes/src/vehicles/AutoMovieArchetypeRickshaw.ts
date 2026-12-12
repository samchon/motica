import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createRickshawArchetype } from "../internal/wheeled-carriages/createRickshawArchetype";
import type { AutoMovieArchetypeCart } from "./AutoMovieArchetypeCart";

/** Canonical producer and authoring contract for Rickshaw. */
export namespace AutoMovieArchetypeRickshaw {
  /**
   * Pedestrian-drawn rickshaw.
   *
   * Its shaft handles lead along +Z from the axle centre. The passenger sits
   * over the axle with a separate footboard.
   *
   * @param params The scene identity and the dimensions and catalogue choices
   *   this carrier admits.
   * @param seed Resolves omitted settings.
   * @returns The digital model and its contacts, or the independent findings
   *   for the selected catalogue profile.
   */
  export function create(
    params: AutoMovieArchetypeRickshaw.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRickshaw.Affordance,
    AutoMovieArchetypeRickshaw.Dimension
  > {
    return createRickshawArchetype(params, seed);
  }

  /**
   * The read rickshaws, each picked whole: `edo89210382` and `edo90360001`,
   * Edo-Tokyo Museum objects 89210382 and 90360001, and `powerhouse245268`, the
   * Powerhouse Museum's 245268.
   */
  export type Model = "edo89210382" | "edo90360001" | "powerhouse245268";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "gripHeight"
    | "length"
    | "mass"
    | "wheelDiameter"
    | "width";

  /**
   * The carts' shared affordance ids, documented on
   * `AutoMovieArchetypeCart.Affordance`. This producer builds `coupling`,
   * `leftShaft`, `rightShaft`, `seat`, `footboard`, `leftSpin` and
   * `rightSpin`.
   */
  export type Affordance = AutoMovieArchetypeCart.Affordance;

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeCart.IParams,
    "id" | "wheelDiameter" | "gripHeight" | "mass"
  > {
    /** A model from this form's catalogue. */
    model?: Model;
  }
}
