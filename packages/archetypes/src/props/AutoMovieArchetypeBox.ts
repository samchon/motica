import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BOX_BANDS } from "../internal/container-geometry/BOX_BANDS";
import { BOX_LOAD } from "../internal/container-geometry/BOX_LOAD";
import { BOX_UNITS } from "../internal/container-geometry/BOX_UNITS";
import { createBoxArchetype } from "../internal/container-geometry/createBoxArchetype";

/** Constructs the box archetype from its recipe. */
export namespace AutoMovieArchetypeBox {
  /**
   * Build a cardboard carton with two side contacts and a stacking face.
   *
   * The box's width is along +X and its bottom is at y = 0. With `sideHandles:
   * true`, two round bars run along the depth at half height, with mounts that
   * join them to the carton. The `left` and `right` affordances sit at the bar
   * centres. The default places those affordances on the carton walls and uses a
   * single box collider.
   *
   * @param params Load, fixed dimensions, and whether to add round side handles.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeBox.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBox.Affordance,
    AutoMovieArchetypeBox.Dimension
  > {
    return createBoxArchetype(params, seed);
  }

  /**
   * The greatest load, kilograms: HSE INDG143 Figure 1, a man's lift close to
   * the body between knuckle and elbow height
   * (https://www.hse.gov.uk/pubns/indg143.pdf).
   */
  export const LOAD: number = BOX_LOAD;

  /**
   * The affordance ids:
   *
   * - `left`, `right`: the +X and -X side walls or the centres of the optional
   *   round handles, at half height.
   * - `top`: the upper face, on which another object rests.
   * - `front`: the `+Z` face, pushed or leaned on.
   */
  export type Affordance = "left" | "right" | "top" | "front";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`, `height`, `depth`: along `+X`, `+Y` and `+Z`.
   * - `mass`: the empty carton, kilograms.
   */
  export type Dimension = "width" | "height" | "depth" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BOX_UNITS;

  /** Box dimensions, load and the optional supported side handles. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene model id. Uses `box` when omitted. */
    id?: string;

    /** Added contents, from zero to 25 kilograms. The default is zero. */
    load?: number;

    /**
     * Add a round 36 mm-diameter handle supported by two mounts on each side.
     * The grip is centred along 220 mm of the bar. The default is false and
     * preserves the side-wall contacts.
     */
    sideHandles?: boolean;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    BOX_BANDS;
}
