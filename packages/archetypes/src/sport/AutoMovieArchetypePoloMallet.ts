import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { POLO_MALLET_BANDS } from "../internal/sport-implements/POLO_MALLET_BANDS";
import { POLO_MALLET_CANE } from "../internal/sport-implements/POLO_MALLET_CANE";
import { POLO_MALLET_GRIP_LENGTH } from "../internal/sport-implements/POLO_MALLET_GRIP_LENGTH";
import { POLO_MALLET_SLING } from "../internal/sport-implements/POLO_MALLET_SLING";
import { POLO_MALLET_UNITS } from "../internal/sport-implements/POLO_MALLET_UNITS";
import { createPoloMalletArchetype } from "../internal/sport-implements/createPoloMalletArchetype";

/** Public operations for Auto Movie Archetype Polo Mallet. */
export namespace AutoMovieArchetypePoloMallet {
  /**
   * The affordance ids:
   *
   * - `grip`: the grip, taken from `-Z`, its length along the shaft.
   * - `sling`: the wrist loop at the grip's end.
   * - `head`: the head's centre, its `+Y` down the shaft's line out of the
   *   mallet.
   * - `face`: the head's forehand side toward `+Z`.
   */
  export type Affordance = "grip" | "sling" | "head" | "face";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: from the head's underside to the grip's end.
   * - `headLength`: the head from end to end.
   * - `headDiameter`: the head across.
   * - `gripDiameter`: the grip's.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "length"
    | "headLength"
    | "headDiameter"
    | "gripDiameter"
    | "mass";

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `poloMallet` when absent. */
    id?: string;
  }

  /**
   * A polo mallet: a cane shaft with a rubber-wrapped grip and a wrist sling at
   * its top, and a cigar-shaped head set across its foot, struck with the
   * head's long side.
   *
   * It stands on its head at the origin, the shaft straight up along `+Y` to
   * the grip's end, the head lying along `X`. `grip` is the grip the hand
   * closes on; `sling` the loop at the grip's end the wrist passes through;
   * `head` the head's centre, its `+Y` running out of the mallet down the
   * shaft's line, the working point a swing carries through the ball (`tip`);
   * `face` the head's side toward `+Z`, its `+Y` out of it, the striking side
   * of a forehand (a backhand strikes with the other side).
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypePoloMallet.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePoloMallet.Affordance,
    AutoMovieArchetypePoloMallet.Dimension
  > {
    return createPoloMalletArchetype(params, seed);
  }

  /** The cane shaft's diameter, metres: an estimate. */
  export const CANE: number = POLO_MALLET_CANE;

  /** The grip's length, metres: an estimate. */
  export const GRIP_LENGTH: number = POLO_MALLET_GRIP_LENGTH;

  /** The sling loop's height, metres: an estimate, wide enough for a wrist. */
  export const SLING: number = POLO_MALLET_SLING;

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = POLO_MALLET_UNITS;

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    POLO_MALLET_BANDS;
}
