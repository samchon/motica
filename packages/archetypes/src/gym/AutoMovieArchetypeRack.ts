import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { RACK_BANDS } from "../internal/load-models/RACK_BANDS";
import { RACK_HOOK } from "../internal/load-models/RACK_HOOK";
import { RACK_KINDS } from "../internal/load-models/RACK_KINDS";
import { RACK_LIP } from "../internal/load-models/RACK_LIP";
import { RACK_POST } from "../internal/load-models/RACK_POST";
import { RACK_SEAT } from "../internal/load-models/RACK_SEAT";
import { RACK_UNITS } from "../internal/load-models/RACK_UNITS";
import { createRack } from "../internal/load-models/createRack";

/** Public operations for Auto Movie Archetype Rack. */
export namespace AutoMovieArchetypeRack {
  /**
   * A squat rack: two uprights, each with a hook a barbell rests on.
   *
   * It stands on the floor with the middle of its footprint at the origin, the
   * uprights on either side of `X`, the hooks reaching toward `-Z`, where the
   * lifter stands. `rest` is the place between the two hooks where the bar's
   * middle lies, on the bar's axis, with `+Y` up.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeRack.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRack.Affordance,
    AutoMovieArchetypeRack.Dimension
  > {
    return createRack(params, seed);
  }

  /** The kinds of rack: `squat`, a squat rack of two uprights with bar hooks. */
  export type Kind = "squat";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = RACK_KINDS;

  /** An upright's square section, metres. An estimate, not read at a source. */
  export const POST: number = RACK_POST;

  /**
   * A hook's reach before its upright, metres. An estimate, not read at a
   * source.
   */
  export const HOOK: number = RACK_HOOK;

  /** A hook's thickness, metres. An estimate, not read at a source. */
  export const LIP: number = RACK_LIP;

  /**
   * How far a resting bar's axis lies above the hook's top, metres: half a 28
   * mm bar.
   */
  export const SEAT: number = RACK_SEAT;

  /**
   * The affordance ids: `rest`, where a bar laid on both hooks has its middle,
   * on the bar's axis, `+Y` up.
   */
  export type Affordance = "rest";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the uprights'.
   * - `width`: between the uprights' middles.
   * - `rest`: a resting bar's axis above the floor.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "width" | "rest" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = RACK_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which rack; `squat` when absent. */
    kind?: Kind;

    /** The model's id, unique in a scene; `rack` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = RACK_BANDS;
}
