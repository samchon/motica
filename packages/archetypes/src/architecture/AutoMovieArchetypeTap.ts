import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { TAP_BANDS } from "../internal/plumbing-fixtures/TAP_BANDS";
import { TAP_SPOUT } from "../internal/plumbing-fixtures/TAP_SPOUT";
import { TAP_TURN } from "../internal/plumbing-fixtures/TAP_TURN";
import { TAP_UNITS } from "../internal/plumbing-fixtures/TAP_UNITS";
import { createTapArchetype } from "../internal/plumbing-fixtures/createTapArchetype";

/** Constructs the tap archetype from its recipe. */
export namespace AutoMovieArchetypeTap {
  /**
   * A single-lever mixer tap of a sink or a basin.
   *
   * It stands on the counter at the origin, its body rising along `+Y` and its
   * spout reaching out along `+Z` over the basin, toward whoever uses it.
   * `lever` is the lever's hub on the body's top, a knob turned about its
   * upright axis, `+Y` up toward the hand that comes from above; `spout` the
   * spout's mouth, facing down, where the water comes out and a hand or a glass
   * is held under.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeTap.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTap.Affordance,
    AutoMovieArchetypeTap.Dimension
  > {
    return createTapArchetype(params, seed);
  }

  /** The spout's diameter, metres: an estimate. */
  export const SPOUT: number = TAP_SPOUT;

  /** The lever's turn from cold to hot, degrees: an estimate. */
  export const TURN: number = TAP_TURN;

  /**
   * The affordance ids:
   *
   * - `lever`: the lever's hub, a knob turned about `+Y`.
   * - `spout`: the spout's mouth, facing down.
   */
  export type Affordance = "lever" | "spout";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the body's top above the counter.
   * - `diameter`: the body's.
   * - `reach`: the spout's mouth out from the body's axis.
   * - `outlet`: the spout's mouth above the counter.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "diameter" | "reach" | "outlet" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = TAP_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `tap` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    TAP_BANDS;
}
