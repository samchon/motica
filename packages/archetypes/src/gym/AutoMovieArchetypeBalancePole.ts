import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BALANCE_POLE_BANDS } from "../internal/balance-apparatus/BALANCE_POLE_BANDS";
import { BALANCE_POLE_UNITS } from "../internal/balance-apparatus/BALANCE_POLE_UNITS";
import { createBalancePole } from "../internal/balance-apparatus/createBalancePole";

/** Public operations for Auto Movie Archetype Balance Pole. */
export namespace AutoMovieArchetypeBalancePole {
  /**
   * A wire walker's balancing pole: a long, heavy rod held across the body.
   *
   * Its middle is at the origin, the pole along `X`. `leftGrip` and `rightGrip`
   * lie `grip` apart about the middle, `+Y` up: the hands take them from above,
   * the left at `+X`.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeBalancePole.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBalancePole.Affordance,
    AutoMovieArchetypeBalancePole.Dimension
  > {
    return createBalancePole(params, seed);
  }

  /** The affordance ids: `leftGrip` and `rightGrip`, `+Y` up, held from above. */
  export type Affordance = "leftGrip" | "rightGrip";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: end to end.
   * - `diameter`: the rod's thickness.
   * - `grip`: between the two grips.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "diameter" | "grip" | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BALANCE_POLE_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `balancePole` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    BALANCE_POLE_BANDS;
}
