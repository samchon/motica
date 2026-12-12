import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BENCH_BANDS } from "../internal/load-models/BENCH_BANDS";
import { BENCH_INSET } from "../internal/load-models/BENCH_INSET";
import { BENCH_LEG } from "../internal/load-models/BENCH_LEG";
import { BENCH_PAD } from "../internal/load-models/BENCH_PAD";
import { BENCH_SEAT } from "../internal/load-models/BENCH_SEAT";
import { BENCH_UNITS } from "../internal/load-models/BENCH_UNITS";
import { createBenchArchetype } from "../internal/load-models/createBenchArchetype";

/** Constructs the bench archetype from its recipe. */
export namespace AutoMovieArchetypeBench {
  /**
   * A flat weight bench: a padded top on four legs, lain on for a press or sat
   * on.
   *
   * It stands on the floor with the middle of its footprint at the origin, its
   * length along `Z`. `surface` is the top, lain on along its length; `seat` is
   * the same top at its `+Z` end, sat on facing `+Z`; `edge` is the middle of
   * the top's `+X` long side, which the upper back leans on across the bench (a
   * hip thrust) with the body out along `+X`.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeBench.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBench.Affordance,
    AutoMovieArchetypeBench.Dimension
  > {
    return createBenchArchetype(params, seed);
  }

  /** The kinds of bench: `flat`, a flat weight bench on four legs. */
  export type Kind = "flat";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["flat"];

  /** The pad's thickness, metres. An estimate, not read at a source. */
  export const PAD: number = BENCH_PAD;

  /** A leg's radius, metres. An estimate, not read at a source. */
  export const LEG: number = BENCH_LEG;

  /**
   * How far the legs stand in from the pad's ends, metres. An estimate, not
   * read at a source.
   */
  export const INSET: number = BENCH_INSET;

  /**
   * The depth of the top's end a sitter takes, metres. An estimate, not read at
   * a source.
   */
  export const SEAT: number = BENCH_SEAT;

  /**
   * The affordance ids:
   *
   * - `surface`: the top, lain on along `Z`.
   * - `seat`: the top's `+Z` end, sat on facing `+Z`.
   * - `edge`: the middle of the top's `+X` long side, leaned on across the bench.
   */
  export type Affordance = "surface" | "seat" | "edge";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: the pad's, along `Z`.
   * - `width`: the pad's, along `X`.
   * - `height`: from the floor to the top of the pad.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "width" | "height" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BENCH_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which bench; `flat` when absent. */
    kind?: Kind;

    /** The model's id, unique in a scene; `bench` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = BENCH_BANDS;
}
