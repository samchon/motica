import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CLIMBING_ROPE_BANDS } from "../internal/suspended-apparatus/CLIMBING_ROPE_BANDS";
import { CLIMBING_ROPE_UNITS } from "../internal/suspended-apparatus/CLIMBING_ROPE_UNITS";
import { createClimbingRope } from "../internal/suspended-apparatus/createClimbingRope";

/** Public operations for Auto Movie Archetype Climbing Rope. */
export namespace AutoMovieArchetypeClimbingRope {
  /**
   * A climbing rope hanging from an overhead anchor, as in a gym or from a
   * hovering helicopter's boom.
   *
   * It hangs above the origin along `+Y`, its anchor `anchor` metres up and its
   * free end `length` below that, a rope longer than its anchor is high lying
   * no lower than the floor. `line` is the rope's middle on its axis, its `+X`
   * along the rope pointing up to the anchor, with the rope's length and
   * radius: a climber grips and locks the feet anywhere along it, and a swinger
   * hangs from it about the anchor.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeClimbingRope.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeClimbingRope.Affordance,
    AutoMovieArchetypeClimbingRope.Dimension
  > {
    return createClimbingRope(params, seed);
  }

  /**
   * The affordance ids: `line`, the rope's middle on its axis, `+X` up the
   * rope.
   */
  export type Affordance = "line";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `anchor`: the anchor above the floor.
   * - `length`: the rope below the anchor, at most the anchor's height.
   * - `diameter`: the rope's thickness.
   * - `mass`: the rope's, kilograms.
   */
  export type Dimension = "anchor" | "length" | "diameter" | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CLIMBING_ROPE_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `climbingRope` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    CLIMBING_ROPE_BANDS;
}
