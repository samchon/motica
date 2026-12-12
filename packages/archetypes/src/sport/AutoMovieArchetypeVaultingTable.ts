import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { VAULTING_TABLE_BANDS } from "../internal/sport-implements/VAULTING_TABLE_BANDS";
import { VAULTING_TABLE_BASE } from "../internal/sport-implements/VAULTING_TABLE_BASE";
import { VAULTING_TABLE_COLUMN } from "../internal/sport-implements/VAULTING_TABLE_COLUMN";
import { VAULTING_TABLE_TOP } from "../internal/sport-implements/VAULTING_TABLE_TOP";
import { VAULTING_TABLE_UNITS } from "../internal/sport-implements/VAULTING_TABLE_UNITS";
import { createVaultingTableArchetype } from "../internal/sport-implements/createVaultingTableArchetype";

/** Constructs the vaulting table archetype from its recipe. */
export namespace AutoMovieArchetypeVaultingTable {
  /**
   * The kinds:
   *
   * - `men`: the men's table, its top 1.34 to 1.36 m up.
   * - `women`: the women's table, its top 1.24 to 1.26 m up.
   */
  export type Kind = "men" | "women";

  /** The affordance ids: `surface`, the top the hands come down on. */
  export type Affordance = "surface";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the top above the floor.
   * - `length`: the top along `Z`, the run's direction.
   * - `width`: the top along `X`.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "length" | "width" | "mass";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which table. */
    kind: Kind;

    /** The model's id, unique in a scene; `vaultingTable` when absent. */
    id?: string;
  }

  /**
   * A vaulting table: the padded top on a pedestal a gymnast's hands push off
   * in a vault.
   *
   * It stands on the floor with the middle of its base at the origin, the
   * gymnast running in from `-Z`. The top is a padded block whose long side
   * runs along `Z`; `surface` is its top, where the hands come down.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeVaultingTable.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeVaultingTable.Affordance,
    AutoMovieArchetypeVaultingTable.Dimension
  > {
    return createVaultingTableArchetype(params, seed);
  }

  /** The top block's thickness, metres. An estimate, not read at a source. */
  export const TOP: number = VAULTING_TABLE_TOP;

  /** The base plate's thickness, metres. An estimate, not read at a source. */
  export const BASE: number = VAULTING_TABLE_BASE;

  /** The column's diameter, metres. An estimate, not read at a source. */
  export const COLUMN: number = VAULTING_TABLE_COLUMN;

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["men", "women"];

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = VAULTING_TABLE_UNITS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = VAULTING_TABLE_BANDS;
}
