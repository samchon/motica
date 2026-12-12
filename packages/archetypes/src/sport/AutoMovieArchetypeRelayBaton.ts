import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { RELAY_BATON_BANDS } from "../internal/sport-implements/RELAY_BATON_BANDS";
import { RELAY_BATON_UNITS } from "../internal/sport-implements/RELAY_BATON_UNITS";
import { createRelayBatonArchetype } from "../internal/sport-implements/createRelayBatonArchetype";

/** Constructs the relay baton archetype from its recipe. */
export namespace AutoMovieArchetypeRelayBaton {
  /**
   * A relay baton: a smooth hollow tube of round section.
   *
   * It stands on its back end at the origin along `+Y`. `grip` is the tube a hand
   * closes on, along its whole length; `front` and `back` are its two ends, each
   * `+Y` out of the tube: the incoming runner pushes one end into the outgoing
   * runner's palm (`relayPass`'s `end`).
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeRelayBaton.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRelayBaton.Affordance,
    AutoMovieArchetypeRelayBaton.Dimension
  > {
    return createRelayBatonArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `grip`: the tube, taken from `-Z` along its whole length.
   * - `front`: the top end, `+Y` out of it.
   * - `back`: the bottom end at the origin, `+Y` down out of it.
   */
  export type Affordance = "grip" | "front" | "back";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: end to end.
   * - `diameter`: across the tube.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "diameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = RELAY_BATON_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `relayBaton` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    RELAY_BATON_BANDS;
}
