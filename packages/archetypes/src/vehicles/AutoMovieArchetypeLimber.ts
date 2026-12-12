import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createLimberArchetype } from "../internal/wheeled-carriages/createLimberArchetype";
import type { AutoMovieArchetypeCart } from "./AutoMovieArchetypeCart";

/** Canonical producer and authoring contract for Limber. */
export namespace AutoMovieArchetypeLimber {
  /**
   * Two-wheeled towing limber.
   *
   * The forward draw contact leads along +Z from the axle. The rear coupling
   * and placed chest move with its frame.
   *
   * @param params The scene identity and the dimensions and catalogue choices
   *   this carrier admits.
   * @param seed Resolves omitted settings.
   * @returns The digital model and its contacts, or the independent findings
   *   for the selected catalogue profile.
   */
  export function create(
    params: AutoMovieArchetypeLimber.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLimber.Affordance,
    AutoMovieArchetypeLimber.Dimension
  > {
    return createLimberArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "length"
    | "mass"
    | "poleLength"
    | "track"
    | "wheelDiameter";

  /**
   * The carts' shared affordance ids, documented on
   * `AutoMovieArchetypeCart.Affordance`. This producer builds `coupling`,
   * `chest`, `seat`, `pintle`, `leftSpin` and `rightSpin`.
   */
  export type Affordance = AutoMovieArchetypeCart.Affordance;

  /**
   * The model's scene id and overrides of the wheel diameter, track, length,
   * pole length and mass.
   */
  export type IParams = Pick<
    AutoMovieArchetypeCart.IParams,
    "id" | "wheelDiameter" | "track" | "length" | "poleLength" | "mass"
  >;
}
