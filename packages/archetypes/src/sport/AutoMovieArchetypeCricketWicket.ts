import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCricketWicketArchetype } from "../internal/sport-implements/createCricketWicketArchetype";

/** Constructs the adult cricket wicket from its recipe. */
export namespace AutoMovieArchetypeCricketWicket {
  /**
   * An adult cricket wicket at the origin, with three separately named stumps
   * and two separately named bails across X.
   *
   * @param params Optional scene id.
   * @param seed Seed for stump diameter.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeCricketWicket.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCricketWicket.Affordance,
    "diameter"
  > {
    return createCricketWicketArchetype(params, seed);
  }

  /*
   * Authorable settings and named aiming and inspection points for an adult wicket. The three stump
   * centers and two bail barrel centers have frames in model metres.
   */
  /**
   * The affordance ids, each an unrotated socket frame with `+Y` up that a
   * delivery aims at or an inspection reads:
   *
   * - `leftStump`, `middleStump`, `rightStump`: each stump's centre, halfway up
   *   its 28 in (0.7112 m) height, the outer two on `-X` and `+X` so the wicket
   *   is 9 in (0.2286 m) wide over the stumps.
   * - `leftBail`, `rightBail`: each bail's barrel centre, 3 mm above the stumps'
   *   tops, the left bail over the gap between the left and middle stumps on
   *   `-X` and the right bail over the other gap on `+X`.
   */
  export type Affordance =
    | "leftStump"
    | "middleStump"
    | "rightStump"
    | "leftBail"
    | "rightBail";

  /** Parameters accepted by this producer. */
  export interface IParams {
    /** Optional scene id; `cricketWicket` when absent. */
    id?: string;
  }
}
