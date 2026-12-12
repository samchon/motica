import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { PARALLEL_BARS_BANDS } from "../internal/suspended-apparatus/PARALLEL_BARS_BANDS";
import { PARALLEL_BARS_SET } from "../internal/suspended-apparatus/PARALLEL_BARS_SET";
import { PARALLEL_BARS_UNITS } from "../internal/suspended-apparatus/PARALLEL_BARS_UNITS";
import { PARALLEL_BARS_UPRIGHT } from "../internal/suspended-apparatus/PARALLEL_BARS_UPRIGHT";
import { createParallelBarsArchetype } from "../internal/suspended-apparatus/createParallelBarsArchetype";

/** Constructs the parallel bars archetype from its recipe. */
export namespace AutoMovieArchetypeParallelBars {
  /**
   * The kinds of bars:
   *
   * - `dipStation`: a gym's dip station.
   * - `parallelBars`: gymnastics' parallel bars.
   */
  export type Kind = "dipStation" | "parallelBars";

  /**
   * The affordance ids:
   *
   * - `barLeft`: the bar on `+X`, its middle on its axis, `+Y` up.
   * - `barRight`: the bar on `-X`.
   */
  export type Affordance = "barLeft" | "barRight";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the bars' axes above the floor.
   * - `length`: each bar's.
   * - `spacing`: between the two bars' axes.
   * - `diameter`: a bar's thickness.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "length" | "spacing" | "diameter" | "mass";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which bars. */
    kind: Kind;

    /** The model's id, unique in a scene; `parallelBars` when absent. */
    id?: string;
  }

  /**
   * Two level bars side by side to bear on with the hands: gymnastics' parallel
   * bars or a gym's dip station.
   *
   * They stand on the floor with the middle of their footprint at the origin,
   * the bars along `Z`, one on each side of `X`. `barLeft` (on `+X`) and
   * `barRight` are the bars' middles, on their axes, with `+Y` up.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeParallelBars.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeParallelBars.Affordance,
    AutoMovieArchetypeParallelBars.Dimension
  > {
    return createParallelBarsArchetype(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["dipStation", "parallelBars"];

  /** An upright's radius, metres. An estimate, not read at a source. */
  export const UPRIGHT: number = PARALLEL_BARS_UPRIGHT;

  /**
   * Where the uprights stand along each bar, as a share of its half length from
   * the middle. An estimate, not read at a source.
   */
  export const SET: number = PARALLEL_BARS_SET;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = PARALLEL_BARS_UNITS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = PARALLEL_BARS_BANDS;
}
