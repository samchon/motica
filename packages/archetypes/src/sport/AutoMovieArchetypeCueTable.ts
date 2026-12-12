import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CUE_TABLE_BANDS } from "../internal/sport-implements/CUE_TABLE_BANDS";
import { CUE_TABLE_UNITS } from "../internal/sport-implements/CUE_TABLE_UNITS";
import { createCueTableArchetype } from "../internal/sport-implements/createCueTableArchetype";

/** Canonical producer and authoring contract for CueTable. */
export namespace AutoMovieArchetypeCueTable {
  /**
   * A 9 ft pool table: its bed, the cushions' nose line round it and the rails
   * outside.
   *
   * The table stands on the floor at the origin, its length along `Z` and its
   * width along `X`. `bed` is the playing surface and the four named rail sites
   * lie on the cushion noses. The left and right sites mark their head-side
   * sections. The four corner and two side pockets have open mouths in the rail
   * and bed and a named target at each mouth. Pocket shelves, liners and
   * returns use a coarse open recess.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeCueTable.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCueTable.Affordance,
    AutoMovieArchetypeCueTable.Dimension
  > {
    return createCueTableArchetype(params, seed);
  }
  /**
   * The affordance ids:
   *
   * - `bed`: the playing surface at `height` above the floor, an unrotated frame
   *   at its centre with `+Y` up; it is `width` along `X` and `length` along
   *   `Z`.
   * - `headRail`, `footRail`, `leftRail`, `rightRail`: the cushions' nose lines
   *   on `-Z`, `+Z`, `+X` and `-X`, at the nose's height above the bed. Each is
   *   a ledge with `+Y` up, `+X` along the cushion and `+Z` out from the bed,
   *   where a hand bridges or a player leans. The head and foot sites run the
   *   cushion between the corner pockets; the side sites run only the section
   *   between the head's corner pocket and the side pocket.
   * - `headLeftPocket`, `headRightPocket`: the corner pockets' mouth centres at
   *   the head end on `+X` and `-X`.
   * - `leftPocket`, `rightPocket`: the side pockets' mouth centres at the long
   *   cushions' middles on `+X` and `-X`.
   * - `footLeftPocket`, `footRightPocket`: the corner pockets' mouth centres at
   *   the foot end on `+X` and `-X`.
   *
   * Every pocket is an unrotated socket frame at the bed's height, the target a
   * shot sends a ball to.
   */
  export type Affordance =
    | "bed"
    | "headRail"
    | "footRail"
    | "leftRail"
    | "rightRail"
    | "headLeftPocket"
    | "headRightPocket"
    | "leftPocket"
    | "rightPocket"
    | "footLeftPocket"
    | "footRightPocket";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`, `length`: the playing surface.
   * - `height`: the bed above the floor.
   * - `nose`: the cushion's nose above the bed, as a share of the ball's
   *   diameter.
   * - `rail`: a rail's width with its cushion.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "width"
    | "length"
    | "height"
    | "nose"
    | "rail"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CUE_TABLE_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `cueTable` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    CUE_TABLE_BANDS;
}
