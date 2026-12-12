import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { FIRE_RING_BANDS } from "../internal/outdoor-structures/FIRE_RING_BANDS";
import { FIRE_RING_SEGMENTS } from "../internal/outdoor-structures/FIRE_RING_SEGMENTS";
import { FIRE_RING_UNITS } from "../internal/outdoor-structures/FIRE_RING_UNITS";
import { createFireRingArchetype } from "../internal/outdoor-structures/createFireRingArchetype";

/** Companion types, constants and bands of {@link AutoMovieArchetypeFireRing}. */
export namespace AutoMovieArchetypeFireRing {
  /**
   * A campground fire ring: a steel band standing on the ground round a fire.
   *
   * It stands on the ground at the origin, `+Y` up, a ring of the read steel
   * plate's thickness, height and diameter, drawn as `SEGMENTS` flat plates
   * round the circle, a construction detail no act reads. `rim` is the ring's
   * top edge on its `+Z` side, facing up, where a foot rests or a pot is set;
   * `fire` is the ground at its centre, `+Y` up the flame, where a production
   * places the fire. It is steel, and stands on soil, which no measured pair
   * covers, so its body carries no friction.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeFireRing.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFireRing.Affordance,
    AutoMovieArchetypeFireRing.Dimension
  > {
    return createFireRingArchetype(params, seed);
  }

  /** The kinds: `campground`, a 30 in campground fire ring. */
  export type Kind = "campground";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["campground"];

  /** The plates the circle is drawn with: a construction detail no act reads. */
  export const SEGMENTS: number = FIRE_RING_SEGMENTS;

  /**
   * The affordance ids:
   *
   * - `rim`: the ring's top edge on its `+Z` side, facing up.
   * - `fire`: the ground at the ring's centre, `+Y` up the flame.
   */
  export type Affordance = "rim" | "fire";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `diameter`: the ring's outside.
   * - `height`: its rim above the ground.
   * - `wall`: its steel plate's thickness.
   * - `mass`: kilograms.
   */
  export type Dimension = "diameter" | "height" | "wall" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = FIRE_RING_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which ring. */
    kind: Kind;

    /** The model's id, unique in a scene; `fireRing` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = FIRE_RING_BANDS;
}
