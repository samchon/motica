import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { PLYO_BOX_BANDS } from "../internal/training-apparatus/PLYO_BOX_BANDS";
import { PLYO_BOX_UNITS } from "../internal/training-apparatus/PLYO_BOX_UNITS";
import { createPlyoBoxArchetype } from "../internal/training-apparatus/createPlyoBoxArchetype";

/** Constructs the plyo box archetype from its recipe. */
export namespace AutoMovieArchetypePlyoBox {
  /**
   * A plyometric box: a closed wooden box stepped or jumped onto.
   *
   * It stands on the floor with the middle of its footprint at the origin.
   * `surface` is its top.
   *
   * The wooden box rests on its wooden base: wood on concrete
   * (`AutoMovieArchetypeFriction`).
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypePlyoBox.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePlyoBox.Affordance,
    AutoMovieArchetypePlyoBox.Dimension
  > {
    return createPlyoBoxArchetype(params, seed);
  }

  /** The kinds of box: `wood`, a closed wooden plyometric box. */
  export type Kind = "wood";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["wood"];

  /** The affordance ids: `surface`, the top. */
  export type Affordance = "surface";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the top above the floor.
   * - `width`: along `X`.
   * - `depth`: along `Z`.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "width" | "depth" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = PLYO_BOX_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which box; `wood` when absent. */
    kind?: Kind;

    /** The model's id, unique in a scene; `plyoBox` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = PLYO_BOX_BANDS;
}
