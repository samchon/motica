import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createShoppingTrolleyArchetype } from "../internal/wheeled-carriages/createShoppingTrolleyArchetype";
import type { AutoMovieArchetypeCart } from "./AutoMovieArchetypeCart";

/** Canonical producer and authoring contract for Shopping Trolley. */
export namespace AutoMovieArchetypeShoppingTrolley {
  /**
   * Shopping trolley.
   *
   * A four-castor basket carrier pushed from the rear bar at −Z. The basket
   * floor supports upright cargo.
   *
   * @param params The scene identity and the dimensions and catalogue choices
   *   this carrier admits.
   * @param seed Resolves omitted settings.
   * @returns The digital model and its contacts, or the independent findings
   *   for the selected catalogue profile.
   */
  export function create(
    params: AutoMovieArchetypeShoppingTrolley.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeShoppingTrolley.Affordance,
    AutoMovieArchetypeShoppingTrolley.Dimension
  > {
    return createShoppingTrolleyArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "gripDiameter"
    | "handleHeight"
    | "handleSpacing"
    | "length"
    | "mass"
    | "wheelDiameter"
    | "width";

  /**
   * The carts' shared affordance ids, documented on
   * `AutoMovieArchetypeCart.Affordance`. This producer builds the push bar's
   * `handle` and the basket's `load`.
   */
  export type Affordance = AutoMovieArchetypeCart.Affordance;

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeCart.IParams,
    | "id"
    | "length"
    | "width"
    | "handleHeight"
    | "handleSpacing"
    | "gripDiameter"
    | "mass"
  > {
    /**
     * The trolley's rear and front castor diameter, selected from the
     * catalogue.
     */
    castor?: AutoMovieArchetypeCart.Castor;
  }
}
