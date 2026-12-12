import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { PULL_UP_BAR_BANDS } from "../internal/training-apparatus/PULL_UP_BAR_BANDS";
import { PULL_UP_BAR_UNITS } from "../internal/training-apparatus/PULL_UP_BAR_UNITS";
import { PULL_UP_BAR_UPRIGHT } from "../internal/training-apparatus/PULL_UP_BAR_UPRIGHT";
import { createPullUpBarArchetype } from "../internal/training-apparatus/createPullUpBarArchetype";

/** Constructs the pull up bar archetype from its recipe. */
export namespace AutoMovieArchetypePullUpBar {
  /**
   * A bar to hang from: a gym's pull-up bar or gymnastics' horizontal bar, a
   * round bar level between two uprights.
   *
   * It stands on the floor with the middle of its footprint at the origin, the
   * bar along `X`. `bar` is the bar's middle, on its axis, with `+Y` up: hands
   * take it from below at any place along its length.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypePullUpBar.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePullUpBar.Affordance,
    AutoMovieArchetypePullUpBar.Dimension
  > {
    return createPullUpBarArchetype(params, seed);
  }

  /**
   * The kinds of bar:
   *
   * - `gym`: a gym's pull-up bar.
   * - `horizontalBar`: gymnastics' horizontal bar.
   */
  export type Kind = "gym" | "horizontalBar";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["gym", "horizontalBar"];

  /** An upright's radius, metres. An estimate, not read at a source. */
  export const UPRIGHT: number = PULL_UP_BAR_UPRIGHT;

  /**
   * The affordance ids: `bar`, the bar's middle on its axis, `+Y` up, hung from
   * below.
   */
  export type Affordance = "bar";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the bar's axis above the floor.
   * - `length`: the bar's, between its uprights.
   * - `diameter`: the bar's thickness.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "length" | "diameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = PULL_UP_BAR_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which bar. */
    kind: Kind;

    /** The model's id, unique in a scene; `pullUpBar` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = PULL_UP_BAR_BANDS;
}
