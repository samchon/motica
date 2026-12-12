import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { STAIRS_BANDS } from "../internal/building-access/STAIRS_BANDS";
import { STAIRS_CLEARANCE } from "../internal/building-access/STAIRS_CLEARANCE";
import { STAIRS_EXTENSION } from "../internal/building-access/STAIRS_EXTENSION";
import { STAIRS_LANDING } from "../internal/building-access/STAIRS_LANDING";
import { STAIRS_OCCUPANCIES } from "../internal/building-access/STAIRS_OCCUPANCIES";
import { STAIRS_STEPS } from "../internal/building-access/STAIRS_STEPS";
import { STAIRS_UNITS } from "../internal/building-access/STAIRS_UNITS";
import { createStairsArchetype } from "../internal/building-access/createStairsArchetype";

/**
 * Creates straight flights with numbered nosings and optional handrail
 * contacts.
 */
export namespace AutoMovieArchetypeStairs {
  /**
   * Creates a straight flight rising along `+Z`, with a level landing at its
   * top.
   *
   * Use `step1` onward as the nosing contacts. The first sits at `z = 0`. Each
   * subsequent one rises by `riser` and advances by `tread`. The final nosing
   * begins the landing. Each selected handrail exposes its sloped gripping
   * run.
   *
   * @param params Riser count, rail sides, occupancy, ID and fixed dimensions.
   *   The default has 12 risers and rails on both sides.
   * @param seed Draws the omitted occupancy and free dimensions. Omit the seed
   *   for `under50` and the midpoint of each free band.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStairs.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStairs.Affordance,
    AutoMovieArchetypeStairs.Dimension
  > {
    return createStairsArchetype(params, seed);
  }

  /** Handrail selection seen while facing uphill along `+Z`. */
  export type Rail = "left" | "right" | "both" | "none";

  /** Accepted `rail` values in the order `left`, `right`, `both`, `none`. */
  export const RAILS: readonly Rail[] = ["left", "right", "both", "none"];

  /** Maximum riser count per flight, 20. The minimum is 2. */
  export const STEPS: number = STAIRS_STEPS;

  /** Horizontal gap from the flight edge to the outside of its rail, 0.038 m. */
  export const CLEARANCE: number = STAIRS_CLEARANCE;

  /** Level rail extension uphill beyond the final nosing, 0.305 m. */
  export const EXTENSION: number = STAIRS_EXTENSION;

  /** Maximum landing depth along the flight, 48 in (1.2192 m). */
  export const LANDING: number = STAIRS_LANDING;

  /**
   * Names the staged contacts on the flight.
   *
   * `step1` through `step<steps>` are ledges facing `-Z`, with the last at the
   * first edge of the landing. `landing` covers the level top. `leftRail` and
   * `rightRail`, when present, are sloped bars on `+X` and `-X`.
   */
  export type Affordance =
    | `step${number}`
    | "landing"
    | "leftRail"
    | "rightRail";

  /**
   * Measurements that determine the model's flight and handrails.
   *
   * In metres, `riser` is the step height, `tread` the nosing-to-nosing run,
   * `width` the occupancy-selected flight width, `railHeight` the vertical
   * height above the nosings to the sloped bar's top, and `railDiameter` the
   * bar diameter. `mass` is kilograms per riser.
   */
  export type Dimension =
    | "riser"
    | "tread"
    | "width"
    | "railHeight"
    | "railDiameter"
    | "mass";

  /** Metres for flight and rail lengths, kilograms per riser for `mass`. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = STAIRS_UNITS;

  /**
   * Width class `under50` for fewer than 50 occupants or `over50` for 50 or
   * more.
   */
  export type Occupancy = "under50" | "over50";

  /**
   * Flight widths in metres by occupancy class.
   *
   * `under50` is 0.914 m and is the seedless default. `over50` is 1.118 m.
   */
  export const OCCUPANCIES: Readonly<
    Record<Occupancy, Readonly<Partial<Record<Dimension, number>>>>
  > = STAIRS_OCCUPANCIES;

  /**
   * Sets the flight's count, rail sides, occupancy, ID and fixed dimensions.
   *
   * Select `occupancy` to set the width. Give a fixed value from its band for
   * any of the other dimensions you need to control.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "width">, number>
  > {
    /**
     * Width class. The seed chooses an omitted class. The seedless default is
     * `under50`.
     */
    occupancy?: Occupancy;

    /**
     * Integer number of risers, 2 through 20, including the final rise onto the
     * landing. Defaults to 12.
     *
     * @minimum 2
     * @maximum 20
     * @multipleOf 1
     */
    steps?: number;

    /** Rail sides while facing uphill. Defaults to `both`. */
    rail?: Rail;

    /** Scene-unique model ID. Defaults to `stairs`. */
    id?: string;
  }

  /**
   * Inclusive intervals for dimensions that callers may fix or let the seed
   * draw.
   *
   * Riser 0.102?0.178 m, tread 0.279?0.3302 m, rail height 0.865?0.965 m, rail
   * diameter 0.032?0.051 m and mass 30?60 kg per riser.
   */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "width">, IAutoMovieArchetypeBand>
  > = STAIRS_BANDS;
}
