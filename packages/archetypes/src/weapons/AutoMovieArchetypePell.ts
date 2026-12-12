import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { PELL_BANDS } from "../internal/stage-prop-geometry/PELL_BANDS";
import { PELL_UNITS } from "../internal/stage-prop-geometry/PELL_UNITS";
import { createPellArchetype } from "../internal/stage-prop-geometry/createPellArchetype";

/** Public operations for Auto Movie Archetype Pell. */
export namespace AutoMovieArchetypePell {
  /**
   * A pell: the upright post a swordsman strikes in solo drill.
   *
   * The post stands on the ground at the origin. `target` is its `+Z` side, the
   * face a drill's cuts and thrusts are aimed at, as wide as the post and as
   * high; a site on it names a height, so a cut to the head and a cut to the
   * leg are two sites of one contact. `top` is the post's upper end.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypePell.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePell.Affordance,
    AutoMovieArchetypePell.Dimension
  > {
    return createPellArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `target`: the post's `+Z` side, facing the striker; its width is the post's
   *   thickness and its depth the post's height.
   * - `top`: the upper end, facing up.
   */
  export type Affordance = "target" | "top";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the post above the ground.
   * - `diameter`: the post's thickness.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "diameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = PELL_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `pell` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    PELL_BANDS;
}
