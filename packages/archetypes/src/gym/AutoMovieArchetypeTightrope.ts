import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { TIGHTROPE_BANDS } from "../internal/balance-apparatus/TIGHTROPE_BANDS";
import { TIGHTROPE_POST } from "../internal/balance-apparatus/TIGHTROPE_POST";
import { TIGHTROPE_UNITS } from "../internal/balance-apparatus/TIGHTROPE_UNITS";
import { createTightrope } from "../internal/balance-apparatus/createTightrope";

/** Public operations for Auto Movie Archetype Tightrope. */
export namespace AutoMovieArchetypeTightrope {
  /**
   * A tightrope or slackline: a wire stretched level between two anchor posts.
   *
   * It stands on the floor with the middle of its span at the origin, the wire
   * along `X`. `bar` is the wire's middle, on its axis, `+Y` up: a walker
   * stands on it anywhere along its length (`lineWalk`, which also takes the
   * sag its load gives it).
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeTightrope.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTightrope.Affordance,
    AutoMovieArchetypeTightrope.Dimension
  > {
    return createTightrope(params, seed);
  }

  /** A post's radius, metres. An estimate, not read at a source. */
  export const POST: number = TIGHTROPE_POST;

  /**
   * The affordance ids: `bar`, the wire's middle on its axis, `+Y` up, stood on
   * from above.
   */
  export type Affordance = "bar";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the wire above the floor.
   * - `span`: between the anchors.
   * - `diameter`: the wire's thickness.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "span" | "diameter" | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = TIGHTROPE_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `tightrope` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    TIGHTROPE_BANDS;
}
