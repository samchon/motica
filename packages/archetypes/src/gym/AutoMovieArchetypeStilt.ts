import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { STILT_BANDS } from "../internal/balance-apparatus/STILT_BANDS";
import { STILT_PLATFORM } from "../internal/balance-apparatus/STILT_PLATFORM";
import { STILT_POLE } from "../internal/balance-apparatus/STILT_POLE";
import { STILT_UNITS } from "../internal/balance-apparatus/STILT_UNITS";
import { createStilt } from "../internal/balance-apparatus/createStilt";

/** Public operations for Auto Movie Archetype Stilt. */
export namespace AutoMovieArchetypeStilt {
  /**
   * A walking stilt: a foot platform strapped under the foot on an upright pole
   * that ends in a rubber tip.
   *
   * It stands on its tip at the origin, the pole along `Y`. `foot` is the
   * platform's top at the pole's head, `+Y` up, `+Z` the toes' way: the sole
   * stands there. `tip` is the pole's foot on the floor.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeStilt.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStilt.Affordance,
    AutoMovieArchetypeStilt.Dimension
  > {
    return createStilt(params, seed);
  }

  /** The pole's radius, metres. An estimate, not read at a source. */
  export const POLE: number = STILT_POLE;

  /** The platform's thickness, metres. An estimate. */
  export const PLATFORM: number = STILT_PLATFORM;

  /**
   * The affordance ids: `foot`, the platform's top; `tip`, the pole's foot on
   * the floor.
   */
  export type Affordance = "foot" | "tip";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the platform's top above the tip.
   * - `length`: the platform's, heel to toe.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "length" | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = STILT_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `stilt` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    STILT_BANDS;
}
