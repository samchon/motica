import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { JAVELIN_BANDS } from "../internal/sport-implements/JAVELIN_BANDS";
import { JAVELIN_CORD } from "../internal/sport-implements/JAVELIN_CORD";
import { JAVELIN_CORD_WIDTH } from "../internal/sport-implements/JAVELIN_CORD_WIDTH";
import { JAVELIN_UNITS } from "../internal/sport-implements/JAVELIN_UNITS";
import { createJavelinArchetype } from "../internal/sport-implements/createJavelinArchetype";

/** Canonical producer and authoring contract for Javelin. */
export namespace AutoMovieArchetypeJavelin {
  /**
   * The categories:
   *
   * - `men`: the men's javelin, 800 g.
   * - `women`: the women's javelin, 600 g.
   */
  export type Kind = "men" | "women";

  /**
   * The affordance ids:
   *
   * - `grip`: the cord over the centre of gravity, taken from `-Z`.
   * - `point`: the tip, its `+Y` out of the javelin.
   */
  export type Affordance = "grip" | "point";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: from the point to the tail.
   * - `diameter`: the shaft's, at its thickest.
   * - `balance`: the centre of gravity's distance from the point.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "diameter" | "balance" | "mass";

  /**
   * The parameters: the category, and any free dimension fixed to a value
   * inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which category. */
    kind: Kind;

    /** The model's id, unique in a scene; `javelin` when absent. */
    id?: string;
  }

  /** Every category, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["men", "women"];

  /**
   * The cord's thickness over the shaft, metres: an estimate inside Technical
   * Rule 38.8's 8 mm over the shaft's diameter.
   */
  export const CORD: number = JAVELIN_CORD;

  /**
   * The cord's width along the shaft, metres, by category: the rule's 150 to
   * 160 mm and 140 to 150 mm, their middles.
   */
  export const CORD_WIDTH: Readonly<Record<Kind, number>> = JAVELIN_CORD_WIDTH;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = JAVELIN_UNITS;

  /** The band of each free dimension, by category. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = JAVELIN_BANDS;

  /**
   * A competition javelin, the men's or the women's.
   *
   * It stands on its point at the origin, the shaft straight up along `+Y` to
   * its tail. `grip` is the cord binding over the centre of gravity, where the
   * throwing hand closes, taken from `-Z`; `point` the metal tip, its `+Y`
   * running out of the javelin, which the throw leads with and the landing
   * plants.
   *
   * @param params The category and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeJavelin.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeJavelin.Affordance,
    AutoMovieArchetypeJavelin.Dimension
  > {
    return createJavelinArchetype(params, seed);
  }
}
