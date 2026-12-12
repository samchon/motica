import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { ROCK_BANDS } from "../internal/rock-geometry/ROCK_BANDS";
import { ROCK_UNITS } from "../internal/rock-geometry/ROCK_UNITS";
import { createRockArchetype } from "../internal/rock-geometry/createRockArchetype";

/** Constructs the rock archetype from its recipe. */
export namespace AutoMovieArchetypeRock {
  /**
   * The kinds, by the Udden-Wentworth size classes:
   *
   * - `cobble`: a cobble, small enough to close one hand round (`grip`).
   * - `boulder`: a boulder, sat or stood on (`top`) and leaned behind (`side`).
   */
  export type Kind = "cobble" | "boulder";

  /** The drawn forms: a seeded irregular convex stone, or the earlier ball. */
  export type Form = "ball" | "irregular";

  /**
   * The affordance ids:
   *
   * - `grip`: a cobble, closed round from `-X`.
   * - `top`: a boulder's highest point, facing up.
   * - `side`: a boulder's `+Z` face at mid-height, facing out.
   */
  export type Affordance = "grip" | "top" | "side";

  /**
   * The free dimensions:
   *
   * - `diameter`: across, metres.
   * - `gravity`: specific gravity, its density over water's.
   */
  export type Dimension = "diameter" | "gravity";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which class. */
    kind: Kind;

    /**
     * The drawn form: `irregular`, a seeded convex stone on a flat base, by
     * default; or `ball`, the earlier sphere resting on one point.
     */
    form?: Form;

    /** The model's id, unique in a scene; `rock` when absent. */
    id?: string;
  }

  /**
   * A loose stone: a cobble a hand picks up, or a boulder a person sits on,
   * hides behind or climbs.
   *
   * By default its form is `irregular`: one seeded convex hull
   * ({@link irregularRockForm}) resting on a flat base at the origin, its
   * largest horizontal extent along X and equal to the drawn diameter. `form:
   * "ball"` draws the earlier form, a ball of the drawn diameter resting on its
   * lowest point at the origin. Its mass is its volume at the drawn specific
   * gravity, so a bigger stone is heavier by the cube of its size. A cobble's
   * `grip` closes one hand round it from `-X` at its centroid, with an aperture
   * of its whole X extent; a boulder's `top` is its highest point, facing up,
   * where a person sits or stands, and its `side` is where a `+Z` ray at half
   * height leaves it, facing out, where one leans or crouches behind it. Its
   * surface is stone, granite's, and it rests on that stone, so its body's
   * friction is stone's on concrete.
   *
   * @param params The kind, the form and any dimension the author fixes.
   * @param seed The seed that draws every dimension left free inside its band
   *   and the irregular form; absent, each dimension takes the middle of its
   *   band and the form is seed 0's.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeRock.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRock.Affordance,
    AutoMovieArchetypeRock.Dimension
  > {
    return createRockArchetype(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["cobble", "boulder"];

  /** Every form, for a caller that reads one at run time. */
  export const FORMS: readonly Form[] = ["ball", "irregular"];

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = ROCK_UNITS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = ROCK_BANDS;
}
