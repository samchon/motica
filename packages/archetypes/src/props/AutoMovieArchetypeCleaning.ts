import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CLEANING_BANDS } from "../internal/handheld-accessories/CLEANING_BANDS";
import { CLEANING_UNITS } from "../internal/handheld-accessories/CLEANING_UNITS";
import { createCleaningArchetype } from "../internal/handheld-accessories/createCleaningArchetype";

/** Constructs the cleaning archetype from its recipe. */
export namespace AutoMovieArchetypeCleaning {
  /**
   * A thing a hand wipes or scrubs with: a cloth folded flat or a sponge.
   *
   * It lies flat on a surface centred over the origin. `grip` is the hold at
   * its middle, pinched for a cloth and closed round for a sponge, its
   * thickness the aperture; `face` its underside, facing down, the side that
   * meets what is wiped.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeCleaning.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCleaning.Affordance,
    AutoMovieArchetypeCleaning.Dimension
  > {
    return createCleaningArchetype(params, seed);
  }

  /**
   * The kinds:
   *
   * - `cloth`: a cleaning cloth folded in four.
   * - `sponge`: a kitchen sponge.
   */
  export type Kind = "cloth" | "sponge";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["cloth", "sponge"];

  /**
   * The affordance ids:
   *
   * - `grip`: the hold at the middle.
   * - `face`: the underside, facing down.
   */
  export type Affordance = "grip" | "face";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`, `length`, `thickness`: the thing's as it lies.
   * - `mass`: kilograms.
   */
  export type Dimension = "width" | "length" | "thickness" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CLEANING_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which thing. */
    kind: Kind;

    /** The model's id, unique in a scene; `cleaning` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = CLEANING_BANDS;
}
