import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createHorseCartArchetype } from "../internal/wheeled-carriages/createHorseCartArchetype";
import type { AutoMovieArchetypeCart } from "./AutoMovieArchetypeCart";

/** Canonical producer and authoring contract for Horse Cart. */
export namespace AutoMovieArchetypeHorseCart {
  /**
   * Horse-drawn two-wheeled cart.
   *
   * The axle crosses X at the origin. The coupling is ahead along +Z. The seat,
   * footboard and driving-line contacts move with the cart.
   *
   * @param params The scene identity and the dimensions and catalogue choices
   *   this carrier admits.
   * @param seed Resolves omitted settings.
   * @returns The digital model and its contacts, or the independent findings
   *   for the selected catalogue profile.
   */
  export function create(
    params: AutoMovieArchetypeHorseCart.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHorseCart.Affordance,
    AutoMovieArchetypeHorseCart.Dimension
  > {
    return createHorseCartArchetype(params, seed);
  }

  /**
   * The read carts, each picked whole: `multiUse`, a multi-use cart, and
   * `dennettGig`, the Dennett gig.
   */
  export type Model = "multiUse" | "dennettGig";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "clearance"
    | "girth"
    | "mass"
    | "seatHeight"
    | "shaftLength"
    | "track"
    | "wheelDiameter"
    | "withersHeight";

  /**
   * The carts' shared affordance ids, documented on
   * `AutoMovieArchetypeCart.Affordance`. This producer builds `coupling`,
   * `seat`, `footboard`, `leftSpin`, `rightSpin`, `leftLine`, `rightLine`,
   * `leftLineGrip`, `rightLineGrip`, `leftLineEnd` and `rightLineEnd`.
   */
  export type Affordance = AutoMovieArchetypeCart.Affordance;

  /** The model identity, dimensions and this form's catalogue choices. */
  export interface IParams extends Pick<
    AutoMovieArchetypeCart.IParams,
    "id" | "track" | "clearance" | "seatHeight" | "withersHeight" | "mass"
  > {
    /** A model from this form's catalogue. */
    model?: Model;
    /** A measured shaft option for the selected cart. */
    shaft?: AutoMovieArchetypeCart.Shaft;
  }
}
