import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { LANDING_MAT_BANDS } from "../internal/sport-implements/LANDING_MAT_BANDS";
import { LANDING_MAT_LAYOUTS } from "../internal/sport-implements/LANDING_MAT_LAYOUTS";
import { LANDING_MAT_UNITS } from "../internal/sport-implements/LANDING_MAT_UNITS";
import { createLandingMatArchetype } from "../internal/sport-implements/createLandingMatArchetype";

/** Constructs the landing mat archetype from its recipe. */
export namespace AutoMovieArchetypeLandingMat {
  /**
   * A landing mat: the foam bed a high jumper or a pole vaulter comes down on.
   *
   * The mat lies on the floor with the middle of its footprint at the origin,
   * its length along `Z` (the direction of the jump) and its width along `X`.
   * `surface` is its top, the place a landing lies on.
   *
   * @param params The kind, a pole vault mat's layout and any dimension the
   *   author fixes.
   * @param seed The seed that draws a pole vault mat's layout when it is not
   *   given and every dimension left free inside its band; absent, the first
   *   layout and the middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeLandingMat.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLandingMat.Affordance,
    AutoMovieArchetypeLandingMat.Dimension
  > {
    return createLandingMatArchetype(params, seed);
  }

  /**
   * The kinds of mat:
   *
   * - `highJump`: a high jump landing mat.
   * - `poleVault`: a pole vault landing mat.
   */
  export type Kind = "highJump" | "poleVault";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["highJump", "poleVault"];

  /** The affordance ids: `surface`, the top. */
  export type Affordance = "surface";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: along `Z`, the jump's direction.
   * - `width`: along `X`.
   * - `height`: the top above the floor.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "width" | "height" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = LANDING_MAT_UNITS;

  /** A pole vault mat's layouts. */
  export type Layout = "without front pads" | "with front pads";

  /**
   * The figures each layout fixes, by kind, the default first: the pole vault's
   * landing area "6 m by 6 m by 0.8 m behind the box, 8 m with the front pads"
   * (at the address `POLE` gives).
   */
  export const LAYOUTS: Readonly<
    Partial<
      Record<
        Kind,
        Readonly<Record<Layout, Readonly<Partial<Record<Dimension, number>>>>>
      >
    >
  > = LANDING_MAT_LAYOUTS;

  /**
   * The parameters: the kind, a pole vault mat's layout, and any free dimension
   * fixed to a value inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which mat. */
    kind: Kind;

    /**
     * A pole vault mat's layout; drawn from the seed when absent. A high jump
     * mat has none.
     */
    layout?: Layout;

    /** The model's id, unique in a scene; `landingMat` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = LANDING_MAT_BANDS;
}
