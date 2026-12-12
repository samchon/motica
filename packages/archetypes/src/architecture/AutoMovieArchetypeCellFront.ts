import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeUnits } from "../core/AutoMovieArchetypeUnits";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CELL_FRONT_BANDS } from "../internal/mounted-fixtures/CELL_FRONT_BANDS";
import { CELL_FRONT_UNITS } from "../internal/mounted-fixtures/CELL_FRONT_UNITS";
import { createCellFrontArchetype } from "../internal/mounted-fixtures/createCellFrontArchetype";

/** Constructs the cell front archetype from its recipe. */
export namespace AutoMovieArchetypeCellFront {
  /**
   * A prison cell's barred front across the cell's width: upright round bars at
   * the maker's centres from the floor to the cell's ceiling, braced by
   * horizontal flat bars at the maker's spacing.
   *
   * The width is the cell's, a site dimension as a wall's run is, so the author
   * gives it; the bars are as many as fit inside it at the maker's centres,
   * centred on it, so no gap is wider than the centres allow.
   * `AutoMovieArchetypeCellFront.REFERENCE` is the narrowest front the read
   * code admits, for a caller that needs one without a cell.
   *
   * The grille stands in the `XY` plane on the floor, centred on the origin,
   * the cell behind it toward `-Z`. `bar1` to `barN` are the upright bars from
   * `-X`, each a bar along `+Y` a hand grips through the gaps.
   *
   * @param params The cell's width and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeCellFront.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCellFront.Affordance,
    AutoMovieArchetypeCellFront.Dimension
  > {
    return createCellFrontArchetype(params, seed);
  }

  /**
   * The affordance ids `bar1` to `barN`: the upright round bars counted from
   * `-X`, `spacing` apart and centred on the front. Each is a bar a hand grips
   * through the gaps in a power grip round its `diameter`, over its whole
   * `height` from the floor to the ceiling. Each frame sits on the bar's axis
   * halfway up, with `+X` up the bar and `+Y` along `+Z`, out of the cell; any
   * turn about the bar is the same grasp.
   */
  export type Affordance = `bar${number}`;

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the grille from the floor.
   * - `diameter`: a bar's round section.
   * - `spacing`: from one bar's centre to the next.
   * - `brace`: from one horizontal flat bar to the next, the first one spacing
   *   up.
   * - `flat`: a flat bar's thickness.
   * - `mass`: kilograms per bar with its share of the flat bars.
   */
  export type Dimension =
    | "height"
    | "diameter"
    | "spacing"
    | "brace"
    | "flat"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CELL_FRONT_UNITS;

  /**
   * The parameters: the cell's width, and any free dimension fixed to a value
   * inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /**
     * The cell's width the front closes, metres, a site dimension: the bars are
     * as many as fit inside it.
     */
    width: number;

    /** The model's id, unique in a scene; `cellFront` when absent. */
    id?: string;
  }

  /**
   * The narrowest front the read code admits, for a caller that needs one
   * without a cell: the cell's door alone, 20 Ill. Adm. Code 720.160(b)(3)(A),
   * the door "a minimum of 6'8" high and 2'4" wide"
   * (https://www.law.cornell.edu/regulations/illinois/Ill-Admin-Code-tit-20-SS-720.160).
   */
  export const REFERENCE: Readonly<IParams> = {
    width: 2 * AutoMovieArchetypeUnits.FOOT + 4 * AutoMovieArchetypeUnits.INCH,
  };

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    CELL_FRONT_BANDS;
}
