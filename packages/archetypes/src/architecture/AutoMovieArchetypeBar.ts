import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BAR_BANDS } from "../internal/mounted-fixtures/BAR_BANDS";
import { BAR_GAP } from "../internal/mounted-fixtures/BAR_GAP";
import { BAR_UNITS } from "../internal/mounted-fixtures/BAR_UNITS";
import { BAR_WALLS } from "../internal/mounted-fixtures/BAR_WALLS";
import { createBarArchetype } from "../internal/mounted-fixtures/createBarArchetype";

/** Creates a deterministic bar fixture and exposes its construction parameters. */
export namespace AutoMovieArchetypeBar {
  /**
   * A horizontal bar a person holds or hangs from: a high bar on two posts, a
   * grab bar on a wall, or a level rail on posts.
   *
   * The bar runs along `+X`, centred above the origin on the floor, and is
   * gripped from above. A grab bar stands off a wall behind it by the clearance
   * the standard fixes; the wall is not part of the model.
   *
   * @param params The kind, a grab bar's wall and any dimension the author
   *   fixes.
   * @param seed The seed that draws a grab bar's wall when it is not given and
   *   every dimension left free inside its band; absent, the rear wall and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeBar.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBar.Affordance,
    AutoMovieArchetypeBar.Dimension
  > {
    return createBarArchetype(params, seed);
  }

  /**
   * The kinds of bar:
   *
   * - `high`: a gymnastics high bar on two posts.
   * - `grab`: a grab bar standing off a wall behind it.
   * - `rail`: a level handrail on posts.
   */
  export type Kind = "high" | "grab" | "rail";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["high", "grab", "rail"];

  /**
   * A grab bar's gap to the wall behind it, metres: the 1-1/2 in (38 mm) of
   * 2010 ADA Standards 609.3.
   */
  export const GAP: number = BAR_GAP;

  /**
   * The affordance id: `bar`, the whole bar, gripped from above at any site
   * along it.
   */
  export type Affordance = "bar";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the top of the bar above the floor.
   * - `diameter`: the bar's round section.
   * - `length`: along `+X`.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "diameter" | "length" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BAR_UNITS;

  /** The walls a grab bar is on: the rear wall and the side wall. */
  export type Wall = "rear" | "side";

  /**
   * Each kind's walls with the least length each takes, metres, the default
   * first: 2010 ADA Standards 604.5, the rear wall bar "at least 36 in (915
   * mm)" and the side wall bar "at least 42 in (1065 mm)" long; the other bars
   * have none.
   */
  export const WALLS: Readonly<
    Partial<
      Record<
        Kind,
        Readonly<Record<Wall, Readonly<Partial<Record<Dimension, number>>>>>
      >
    >
  > = BAR_WALLS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which bar. */
    kind: Kind;

    /**
     * The wall a grab bar is on, whose least length it takes; drawn from the
     * seed when absent. Other bars have none.
     */
    wall?: Wall;

    /** The model's id, unique in a scene; `bar` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = BAR_BANDS;
}
