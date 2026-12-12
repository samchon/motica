import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { DUMBBELL_BANDS } from "../internal/load-models/DUMBBELL_BANDS";
import { DUMBBELL_KINDS } from "../internal/load-models/DUMBBELL_KINDS";
import { DUMBBELL_SQUAT } from "../internal/load-models/DUMBBELL_SQUAT";
import { DUMBBELL_UNITS } from "../internal/load-models/DUMBBELL_UNITS";
import { createDumbbellArchetype } from "../internal/load-models/createDumbbellArchetype";

/** Public operations for Auto Movie Archetype Dumbbell. */
export namespace AutoMovieArchetypeDumbbell {
  /**
   * A dumbbell: a short handle with a steel head at each end, held in one hand.
   *
   * It lies along `X` with the handle's middle at the origin. Each head is a
   * solid steel cylinder as thick as its own radius times `SQUAT`, sized so the
   * two heads and the handle weigh the dumbbell's mass, so a heavier one is
   * larger. `grip` is the handle, taken from the `-Z` side.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeDumbbell.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDumbbell.Affordance,
    AutoMovieArchetypeDumbbell.Dimension
  > {
    return createDumbbellArchetype(params, seed);
  }

  /**
   * The kinds of dumbbell: `fixed`, a fixed-weight dumbbell whose steel heads
   * grow with its mass.
   */
  export type Kind = "fixed";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = DUMBBELL_KINDS;

  /** A head's thickness in its own radii. An estimate, not read at a source. */
  export const SQUAT: number = DUMBBELL_SQUAT;

  /**
   * The affordance ids: `grip`, the handle between the heads, taken from the
   * `-Z` side.
   */
  export type Affordance = "grip";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `handle`: the handle's length between the heads.
   * - `diameter`: the handle's thickness.
   * - `mass`: kilograms.
   */
  export type Dimension = "handle" | "diameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = DUMBBELL_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which dumbbell; `fixed` when absent. */
    kind?: Kind;

    /** The model's id, unique in a scene; `dumbbell` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = DUMBBELL_BANDS;
}
