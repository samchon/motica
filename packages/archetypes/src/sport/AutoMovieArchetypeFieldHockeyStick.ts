import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createFieldHockeyStickArchetype } from "../internal/sport-implements/createFieldHockeyStickArchetype";
import type { AutoMovieArchetypeStick } from "./AutoMovieArchetypeStick";

/** Canonical producer and authoring contract for FieldHockeyStick. */
export namespace AutoMovieArchetypeFieldHockeyStick {
  /**
   * A field hockey stick with a flat head face and round shaft grip.
   *
   * The head sits on the ground at the origin. The shaft points up and the
   * playing face points +Z.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeFieldHockeyStick.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFieldHockeyStick.Affordance,
    AutoMovieArchetypeFieldHockeyStick.Dimension
  > {
    return createFieldHockeyStickArchetype(params, seed);
  }
  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "head" | "length" | "mass" | "width";

  /**
   * The affordance ids:
   *
   * - `blade`: the flat playing face of the head on `+Z`, where the stick meets
   *   the ball. Its frame sits 2.5 cm along `+X` from the heel, halfway up the
   *   head's foot, with `+Y` out of the face along `+Z` and `+X` along the toe.
   *   The contact is the 0.1 m toe long across and the head's height (`head`)
   *   deep.
   * - `grip`: the whole round shaft above the head, held by both hands. Its frame
   *   sits on the shaft's axis at the shaft's middle, with `+X` up the shaft
   *   and `+Y` toward `+Z`, the face's side. The hands close round the shaft's
   *   diameter (`width`), and any turn about it is the same grasp.
   */
  export type Affordance = "blade" | "grip";

  /** The identifier and overrides available within this profile. */
  export type IParams = Pick<
    AutoMovieArchetypeStick.IParams,
    "id" | "length" | "head" | "width" | "mass"
  >;
}
