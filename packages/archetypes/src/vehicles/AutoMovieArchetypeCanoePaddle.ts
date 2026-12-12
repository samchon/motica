import "@automovie/engine";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CANOE_PADDLE_BANDS } from "../internal/watercraft-geometry/CANOE_PADDLE_BANDS";
import { CANOE_PADDLE_UNITS } from "../internal/watercraft-geometry/CANOE_PADDLE_UNITS";
import { createCanoePaddleArchetype } from "../internal/watercraft-geometry/createCanoePaddleArchetype";

/** Constructs the canoe paddle archetype from its recipe. */
export namespace AutoMovieArchetypeCanoePaddle {
  /**
   * Build a single-blade wooden canoe paddle with a transverse T-grip.
   *
   * The blade points along local `-X`. `shaftGrip` lies along the shaft near
   * the blade. The transverse `topGrip` is at the `+X` end. `bladeTip` marks
   * the opposite end. The reference is the published 56-inch model.
   *
   * @param params Optional scene ID and explicit reference figures in metres or
   *   kilograms as listed in {@link UNITS}.
   * @param seed Optional seed for the factory. The dimension bands are fixed.
   * @returns The canoe paddle and its authored contacts, or the independent findings.
   */
  export function create(
    params: AutoMovieArchetypeCanoePaddle.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCanoePaddle.Affordance,
    AutoMovieArchetypeCanoePaddle.Dimension
  > {
    return createCanoePaddleArchetype(params, seed);
  }

  /* Shaft and blade dimensions and three contact ids of the single-bladed paddle. */
  /**
   * `shaftGrip` is the lower grip, `topGrip` the T-grip, and `bladeTip` the wet
   * end.
   */
  export type Affordance = "shaftGrip" | "topGrip" | "bladeTip";
  /** Overall length and blade dimensions in metres, mass in kilograms. */
  export type Dimension = "length" | "bladeLength" | "bladeWidth" | "mass";
  /** Optional scene ID and values equal to the fixed figures in {@link BANDS}. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject ID. Defaults to `canoePaddle`. */
    id?: string;
  }
  /** Units for the paddle envelope, blade size and mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CANOE_PADDLE_UNITS;
  /** Fixed 56-inch model envelope, blade dimensions and product mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    CANOE_PADDLE_BANDS;
}
