import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { GLOVE_BANDS } from "../internal/wearable-geometry/GLOVE_BANDS";
import { GLOVE_KINDS } from "../internal/wearable-geometry/GLOVE_KINDS";
import { GLOVE_THICKNESS } from "../internal/wearable-geometry/GLOVE_THICKNESS";
import { GLOVE_UNITS } from "../internal/wearable-geometry/GLOVE_UNITS";
import { createGloveArchetype } from "../internal/wearable-geometry/createGloveArchetype";

/** Public operations for Auto Movie Archetype Glove. */
export namespace AutoMovieArchetypeGlove {
  /**
   * The kinds of baseball glove:
   *
   * - `fielder`: a fielder's glove.
   * - `catcher`: a catcher's mitt.
   */
  export type Kind = "fielder" | "catcher";

  /**
   * The affordance ids:
   *
   * - `hand`: the wrist opening, its `+Y` out of it toward `-Z`.
   * - `pocket`: the catching face, facing up, a half of the width and a third of
   *   the length.
   */
  export type Affordance = "hand" | "pocket";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: from the wrist's end to the fingers' tips.
   * - `width`: across the palm.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "width" | "mass";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which glove. */
    kind: Kind;

    /** The model's id, unique in a scene; `glove` when absent. */
    id?: string;
  }

  /**
   * A baseball glove: a fielder's glove or a catcher's mitt.
   *
   * It lies on its back on the floor, the pocket up, the fingers toward `+Z`
   * and the wrist opening toward `-Z`, its centre over the origin. `hand` is
   * the wrist opening the hand slides into, its `+Y` out of the opening;
   * `pocket` the catching face a ball comes to, facing up. A glove is worn on
   * the hand (`IHumanProp.worn`), so a catch reads the pocket where the hand
   * carries it.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeGlove.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeGlove.Affordance,
    AutoMovieArchetypeGlove.Dimension
  > {
    return createGloveArchetype(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = GLOVE_KINDS;

  /** The glove's thickness lying on its back, metres, by kind: estimates. */
  export const THICKNESS: Readonly<Record<Kind, number>> =
    GLOVE_THICKNESS;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = GLOVE_UNITS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = GLOVE_BANDS;
}
