import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { WALL_BANDS } from "../internal/mounted-fixtures/WALL_BANDS";
import { WALL_MASONRY_MODULE } from "../internal/mounted-fixtures/WALL_MASONRY_MODULE";
import { WALL_UNITS } from "../internal/mounted-fixtures/WALL_UNITS";
import { createWallArchetype } from "../internal/mounted-fixtures/createWallArchetype";

/** Constructs the wall archetype from its recipe. */
export namespace AutoMovieArchetypeWall {
  /**
   * A piece of wall: a full-height wall to lean on, or a low wall to sit on,
   * vault or mantle.
   *
   * The wall stands in the `XY` plane on the floor, centred on the origin, its
   * front face toward `+Z`. `face` is that front face, leaned or pushed on; `top`
   * is the front edge of its top, a ledge a body climbs or hangs from; a low
   * wall's top is also a `seat` facing `+Z`.
   *
   * A wall with a `breach` and a `fractureEnergy` breaks there
   * (`AutoMovieArchetype.broken`): it is laid in masonry courses, each block of
   * the breach its own fragment set, and the rest of each course and the whole
   * courses beside the breach stay as the remainder.
   *
   * @param params The kind, any dimension the author fixes, and an optional
   *   breach with its fracture calibration.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeWall.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWall.Affordance,
    AutoMovieArchetypeWall.Dimension
  > {
    return createWallArchetype(params, seed);
  }

  /**
   * The kinds of wall: `full` rises to a ceiling, `low` ends between seat
   * height and guard height.
   */
  export type Kind = "full" | "low";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["full", "low"];

  /**
   * The affordance ids:
   *
   * - `face`: the `+Z` face.
   * - `top`: the front edge of the top, facing `+Z`.
   * - `seat`: a low wall's top as a seat facing `+Z`.
   */
  export type Affordance = "face" | "top" | "seat";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the top above the floor.
   * - `length`: along `+X`.
   * - `thickness`: along `+Z`.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "length" | "thickness" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = WALL_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which wall. */
    kind: Kind;

    /** The model's id, unique in a scene; `wall` when absent. */
    id?: string;

    /**
     * Where a hit breaks the wall; no source fixes it, so a breaking wall
     * names it. Requires `fractureEnergy`.
     */
    breach?: IBreach;

    /**
     * The scene's finite positive fracture calibration for the breach, joules.
     * Requires `breach`.
     */
    fractureEnergy?: number;
  }

  /**
   * The breach: a rectangle on the wall's face, metres. Every masonry block
   * whose centre lies inside it breaks off, so the hole's edges follow the
   * courses' joints.
   */
  export interface IBreach {
    /** Its centre along `+X` from the wall's centre. */
    centre: number;

    /** Its bottom above the floor. */
    bottom: number;

    /** Its width along `X`. */
    width: number;

    /** Its height. */
    height: number;
  }

  /**
   * The masonry module a breaking wall is coursed on: an ASTM C90 concrete
   * block, nominally 16 in long and 8 in high, whose faces are 3/8 in short of
   * the module for the mortar joint
   * (https://en.wikipedia.org/wiki/Concrete_masonry_unit). Each block fills
   * its module, joint included, so the wall stays solid; courses run in half
   * bond.
   */
  export const MODULE: Readonly<{ length: number; height: number }> =
    WALL_MASONRY_MODULE;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = WALL_BANDS;
}
