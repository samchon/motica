import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageJacketArchetype } from "../internal/stage-prop-geometry/createStageJacketArchetype";

/** Public operations for Auto Movie Archetype Stage Jacket. */
export namespace AutoMovieArchetypeStageJacket {
  /**
   * An open-front short-sleeve stage jacket with two hollow sleeve passages.
   *
   * The model's origin is at the middle of the upper back. Positive Y points up
   * and positive Z faces forward. Each sleeve's opening faces up in model space
   * and fits around the wearer's upper arm. One visible zipper pull travels
   * along the placket from its lower stop toward the neck.
   *
   * @param params An optional identity and authored dimensions in metres.
   * @param seed Selects dimensions left unbound by the author.
   * @returns The admitted model or independent authored input findings.exit and closure contacts.
   */
  export function create(
    params: AutoMovieArchetypeStageJacket.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageJacket.Affordance,
    AutoMovieArchetypeStageJacket.Dimension
  > {
    return createStageJacketArchetype(params, seed);
  }

  /**
   * The affordance ids. The jacket's origin is the middle of the upper back,
   * `+Y` up and `+Z` forward:
   *
   * - `leftSleeveOpening`, `rightSleeveOpening`: each sleeve's top opening at the
   *   shoulder line on `+X` and `-X`, an aperture `sleeveWidth` square whose
   *   `+Y` points back along `-Z`, through which the arm goes in.
   * - `leftSleeveExit`, `rightSleeveExit`: where the arm leaves each sleeve, at
   *   the sleeve's bottom `sleeveLength` below, an unrotated socket.
   * - `hold`: the front collar edge, a 7 cm handle a hand holds in a power grip
   *   round its 36 mm, its `+Y` out along `+Z`; any turn about it is the same
   *   grasp.
   * - `backCollar`: the same handle on the back panel's collar edge, its `+Y` out
   *   along `-Z`, which a dresser standing behind the wearer takes.
   * - `wear`: the origin, an unrotated socket that seats on the wearer's upper
   *   back.
   * - `zip`: the zipper pull on the front placket, a slider whose travel moves it
   *   up toward the neck by up to `zipTravel`.
   */
  export type Affordance =
    | "leftSleeveOpening"
    | "leftSleeveExit"
    | "rightSleeveOpening"
    | "rightSleeveExit"
    | "hold"
    | "backCollar"
    | "wear"
    | "zip";

  /** The overall torso, clear short sleeves and zipper travel as metre values. */
  export type Dimension =
    | "width"
    | "depth"
    | "length"
    | "sleeveWidth"
    | "sleeveLength"
    | "zipTravel";

  /** Input constraints and optional scene identity. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The garment's stable scene identity. */
    id?: string;
  }
}
