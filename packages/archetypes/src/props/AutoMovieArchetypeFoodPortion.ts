import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createFoodPortionArchetype } from "../internal/handheld-accessories/createFoodPortionArchetype";
import { FOOD_PORTION_KINDS } from "../internal/tableware-geometry/FOOD_PORTION_KINDS";

/** Public operations for Auto Movie Archetype Food Portion. */
export namespace AutoMovieArchetypeFoodPortion {
  /**
   * A plated portion of food: a steak cut at the table, a bite-sized piece of
   * it, or a morsel taken with chopsticks or a serving spoon.
   *
   * The portion is a slab standing on its underside at the origin, its width
   * along `X`. `top` is its upper face, the surface a knife saws and a fork's
   * tines pin, facing `+Y`; `base` is the underside, the socket set on a plate;
   * `pick` is the centre of its upper face, where a fork's tines or chopstick
   * tips take it.
   *
   * @param params The kind and the optional scene id.
   * @returns The portion and its contacts in metres, or a finding for an unknown kind.
   */
  export function create(
    params: AutoMovieArchetypeFoodPortion.IParams,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFoodPortion.Affordance,
    AutoMovieArchetypeFoodPortion.Dimension
  > {
    return createFoodPortionArchetype(params);
  }

  /**
   * The kinds:
   *
   * - `steak`: a whole steak cut at the table.
   * - `piece`: a bite-sized piece cut from it.
   * - `morsel`: a morsel taken with chopsticks or a serving spoon.
   */
  export type Kind = "steak" | "piece" | "morsel";

  /** Every kind. */
  export const KINDS: readonly Kind[] = FOOD_PORTION_KINDS;

  /**
   * The affordance ids. The portion is a slab standing on its underside at the
   * origin, its width along `X`, and each frame is unrotated with `+Y` up:
   *
   * - `top`: the upper face at the portion's height, the surface a knife saws and
   *   a fork's tines pin, its width along `X` by its depth along `Z`.
   * - `base`: the underside at the origin, the socket set down on a plate.
   * - `pick`: the centre of the upper face, a socket where a fork's tines or
   *   chopstick tips take the portion.
   */
  export type Affordance = "top" | "base" | "pick";

  /** The width, the height and the mass. */
  export type Dimension = "width" | "height" | "mass";

  /** The kind and the scene id. */
  export interface IParams {
    /** Which portion. */
    kind: Kind;

    /** The model's id, unique in a scene; the kind when absent. */
    id?: string;
  }

  /** A portion's size, metres and kilograms. */
  export interface ISize {
    /** The portion's width along `X`, metres. */
    width: number;

    /** The portion's height along `Y`, metres. */
    height: number;

    /** The portion's depth along `Z`, metres. */
    depth: number;

    /** The portion's mass, kilograms. */
    mass: number;
  }
}
