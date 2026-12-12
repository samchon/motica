import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { TRAMPOLINE_BANDS } from "../internal/training-apparatus/TRAMPOLINE_BANDS";
import { TRAMPOLINE_BED } from "../internal/training-apparatus/TRAMPOLINE_BED";
import { TRAMPOLINE_MARGIN } from "../internal/training-apparatus/TRAMPOLINE_MARGIN";
import { TRAMPOLINE_RAIL } from "../internal/training-apparatus/TRAMPOLINE_RAIL";
import { TRAMPOLINE_UNITS } from "../internal/training-apparatus/TRAMPOLINE_UNITS";
import { createTrampolineArchetype } from "../internal/training-apparatus/createTrampolineArchetype";

/** Constructs the trampoline archetype from its recipe. */
export namespace AutoMovieArchetypeTrampoline {
  /**
   * A trampoline: a sprung bed laced inside a frame on legs.
   *
   * It stands on the floor with the middle of the bed over the origin, the bed's
   * length along `Z`. `bed` is the bed's middle at rest, `+Y` up: a jumper
   * bounces anywhere on it, the bed giving under load by the jumping law's
   * force-deflection relation.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeTrampoline.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTrampoline.Affordance,
    AutoMovieArchetypeTrampoline.Dimension
  > {
    return createTrampolineArchetype(params, seed);
  }

  /** The bed's drawn thickness, metres. */
  export const BED: number = TRAMPOLINE_BED;

  /**
   * The frame's margin around the bed, where the springs run, metres (the
   * norm's frame less its bed, halved).
   */
  export const MARGIN: number = TRAMPOLINE_MARGIN;

  /** A rail's and a leg's radius, metres. An estimate. */
  export const RAIL: number = TRAMPOLINE_RAIL;

  /** The affordance ids: `bed`, the bed's middle at rest, `+Y` up. */
  export type Affordance = "bed";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the bed above the floor.
   * - `width`: the bed's, across.
   * - `length`: the bed's, along.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "width" | "length" | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = TRAMPOLINE_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `trampoline` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    TRAMPOLINE_BANDS;
}
