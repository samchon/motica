import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SURFBOARD_BANDS } from "../internal/wearable-geometry/SURFBOARD_BANDS";
import { SURFBOARD_MODELS } from "../internal/wearable-geometry/SURFBOARD_MODELS";
import { SURFBOARD_UNITS } from "../internal/wearable-geometry/SURFBOARD_UNITS";
import { createSurfboardArchetype } from "../internal/wearable-geometry/createSurfboardArchetype";

/** Public operations for Auto Movie Archetype Surfboard. */
export namespace AutoMovieArchetypeSurfboard {
  /**
   * A shortboard lying flat on the ground, its length along `Z` and its nose
   * toward `-Z`.
   *
   * It is one of the maker's three boards read, whole: the model given, or one
   * drawn from the seed. `deck` is its top, the surface the feet stand on and
   * the chest lies on. `frontStance` and `rearStance` mark provisional foot
   * sites at one fifth of the board's length to either side of the middle.
   * `rail` is the carry grip on the `+X` edge. Both lower rail lines can be
   * sampled on a moving prop.
   *
   * @param params The board and any dimension the author fixes.
   * @param seed The seed that draws the board when it is not given and every
   *   dimension left free inside its band; absent, the first board and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSurfboard.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSurfboard.Affordance,
    AutoMovieArchetypeSurfboard.Dimension
  > {
    return createSurfboardArchetype(params, seed);
  }

  /**
   * The boards read, Lost's Driver 2.0 by length: `5'10`, the default, `6'0`
   * and `6'2`.
   */
  export type Model = "5'10" | "6'0" | "6'2";

  /**
   * The dimensions, metres unless stated:
   *
   * - `length`, `width`, `thickness`: the board's, its model's.
   * - `mass`: kilograms, free.
   */
  export type Dimension = "length" | "width" | "thickness" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SURFBOARD_UNITS;

  /**
   * Each board's figures, metres, the default first: Lost Driver 2.0 size
   * chart, 5'10 x 18.75 x 2.36 in, 6'0 x 19.18 x 2.40 in, 6'2 x 19.50 x 2.50 in
   * (https://lostsurfboards.com/surfboards/driver/).
   */
  export const MODELS: Readonly<
    Record<Model, Readonly<Partial<Record<Dimension, number>>>>
  > = SURFBOARD_MODELS;

  /**
   * The affordance ids:
   *
   * - `deck`: the top, the surface the feet and the chest meet.
   * - `rail`: the `+X` edge at the board's middle and half its thickness, a
   *   handle whose `+X` runs along the edge and whose aperture is the
   *   thickness.
   * - `prone`: the central deck patch used when mounting from water.
   * - `leftPalm`, `rightPalm`: the opposing material patches for a surfer facing
   *   the nose.
   * - `frontStance`, `rearStance`: provisional deck sites for the feet.
   * - `leftRail`, `rightRail`: the lower long edges for pose readings.
   */
  export type Affordance =
    | "deck"
    | "prone"
    | "leftPalm"
    | "rightPalm"
    | "rail"
    | "frontStance"
    | "rearStance"
    | "leftRail"
    | "rightRail";

  /** The parameters: the board, and the mass fixed to a value inside its band. */
  export interface IParams extends Partial<Record<"mass", number>> {
    /** Which board; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `surfboard` when absent. */
    id?: string;
  }

  /** The band of the free dimension. */
  export const BANDS: Readonly<Record<"mass", IAutoMovieArchetypeBand>> =
    SURFBOARD_BANDS;
}
