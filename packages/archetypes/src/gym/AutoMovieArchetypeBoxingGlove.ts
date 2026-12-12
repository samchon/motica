import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BOXING_GLOVE_BANDS } from "../internal/training-apparatus/BOXING_GLOVE_BANDS";
import { BOXING_GLOVE_CUFF } from "../internal/training-apparatus/BOXING_GLOVE_CUFF";
import { BOXING_GLOVE_UNITS } from "../internal/training-apparatus/BOXING_GLOVE_UNITS";
import { BOXING_GLOVE_WEIGHTS } from "../internal/training-apparatus/BOXING_GLOVE_WEIGHTS";
import { createBoxingGloveArchetype } from "../internal/training-apparatus/createBoxingGloveArchetype";

/** Constructs the boxing glove archetype from its recipe. */
export namespace AutoMovieArchetypeBoxingGlove {
  /**
   * A boxing glove, lying on its palm with the fist toward `+Z` and the cuff
   * back along `-Z`.
   *
   * `wear` is the socket the hand goes into: the fist's hollow where the palm's
   * middle sits, `+Y` out of the cuff's mouth along `-Z`, the way the hand
   * comes in. `face` is the striking face, the knuckle end of the fist, `+Y`
   * out along `+Z`, the way a punch lands.
   *
   * @param params The glove's weight and any dimension the author fixes.
   * @param seed The seed that draws the weight when it is not given and every
   *   dimension left free inside its band; absent, the first weight and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeBoxingGlove.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBoxingGlove.Affordance,
    AutoMovieArchetypeBoxingGlove.Dimension
  > {
    return createBoxingGloveArchetype(params, seed);
  }

  /**
   * The cuff's width and height as a share of the fist's, about three quarters
   * as IBA Appendix 11's side view draws it: a construction proportion read off
   * the figure, which places no contact.
   */
  export const CUFF: number = BOXING_GLOVE_CUFF;

  /**
   * The affordance ids:
   *
   * - `wear`: the socket the hand goes into, `+Y` out of the cuff.
   * - `face`: the striking face at the knuckle end.
   */
  export type Affordance = "wear" | "face";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: the fist from the cuff's seam to the knuckle end, along `Z`.
   * - `height`: the fist's, along `Y`.
   * - `width`: the fist's across, along `X`.
   * - `cuff`: the cuff's length behind the fist.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "height" | "width" | "cuff" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BOXING_GLOVE_UNITS;

  /** The glove weights the rules set. */
  export type Weight = "8oz" | "10oz" | "12oz";

  /**
   * Each weight's mass, kilograms, the default first: IBA rule 45.6, "8, 10 and
   * 12 oz gloves (227 to 340 g) by weight category".
   */
  export const WEIGHTS: Readonly<
    Record<Weight, Readonly<Partial<Record<Dimension, number>>>>
  > = BOXING_GLOVE_WEIGHTS;

  /**
   * The parameters: the weight, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "mass">, number>
  > {
    /** The glove's weight; drawn from the seed when absent. */
    weight?: Weight;

    /** The model's id, unique in a scene; `boxingGlove` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "mass">, IAutoMovieArchetypeBand>
  > = BOXING_GLOVE_BANDS;
}
