import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { LADDER_BANDS } from "../internal/building-access/LADDER_BANDS";
import { LADDER_RUNGS } from "../internal/building-access/LADDER_RUNGS";
import { LADDER_UNITS } from "../internal/building-access/LADDER_UNITS";
import { createLadderArchetype } from "../internal/building-access/createLadderArchetype";

/** Creates upright or leaning ladders with numbered rung and rail grips. */
export namespace AutoMovieArchetypeLadder {
  /**
   * Creates an aluminium ladder with the feet at floor height and rung grips
   * facing the climber's approach from `+Z`.
   *
   * A `fixed` ladder rises vertically. A `leaning` ladder rises toward `-Z` at
   * 75.522? from the floor. Numbered rungs start one spacing above the feet, and
   * the two rails extend one spacing beyond the final rung.
   *
   * @param params Required kind, optional count, ID and fixed dimensions.
   *   Omitting the count gives ten rungs.
   * @param seed Draws omitted dimensions within the chosen kind. Without a seed
   *   each takes its band midpoint.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeLadder.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLadder.Affordance,
    AutoMovieArchetypeLadder.Dimension
  > {
    return createLadderArchetype(params, seed);
  }

  /** `fixed` selects vertical rails. `leaning` tilts the rails toward `-Z`. */
  export type Kind = "fixed" | "leaning";

  /** Accepted ladder kinds in the order `fixed`, `leaning`. */
  export const KINDS: readonly Kind[] = ["fixed", "leaning"];

  /** Maximum number of rungs per ladder, 30. The minimum is 2. */
  export const RUNGS: number = LADDER_RUNGS;

  /**
   * Names round power-grip contacts for climbing.
   *
   * `rung1` through `rung<rungs>` run across the ladder along `+X` and each
   * targets its own drawn cylinder. `leftRail` at `+X` and `rightRail` at `-X`
   * run uphill along their rail axes.
   */
  export type Affordance = `rung${number}` | "leftRail" | "rightRail";

  /**
   * Measurements of rung spacing, grips, pitch and weight.
   *
   * `spacing` is rung separation along the ladder, `width` the clear distance
   * between the rails, and `rungDiameter` the diameter shared by rungs and
   * rails, all in metres. `pitch` is in degrees above horizontal and `mass` is
   * kilograms per rung.
   */
  export type Dimension =
    | "spacing"
    | "width"
    | "rungDiameter"
    | "pitch"
    | "mass";

  /**
   * Metres for rung lengths, degrees for `pitch`, and kilograms per rung for
   * `mass`.
   */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = LADDER_UNITS;

  /**
   * Selects the ladder kind and optionally fixes rung count, ID and dimensions.
   *
   * Use the chosen kind's `BANDS` for fixed settings. The kind sets the pitch
   * through a band with equal endpoints.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Required choice of upright `fixed` or tilted `leaning` geometry. */
    kind: Kind;

    /**
     * Integer rung count from 2 through 30. Defaults to 10.
     *
     * @minimum 2
     * @maximum 30
     * @multipleOf 1
     */
    rungs?: number;

    /** Scene-unique model ID. Defaults to `ladder`. */
    id?: string;
  }

  /**
   * Inclusive bands for each ladder kind.
   *
   * Both use 0.25?0.36 m spacing and 0.025?0.035 m diameter. `fixed` takes
   * 0.41?0.50 m width, 90? pitch and 1.5?3 kg per rung. `leaning` takes
   * 0.29?0.41 m width, arccos(0.25) in degrees and 0.8?1.5 kg per rung.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = LADDER_BANDS;
}
