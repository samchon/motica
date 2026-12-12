import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createBasketballHoopArchetype } from "../internal/field-and-court/createBasketballHoopArchetype";
import { type AutoMovieArchetypeGoal } from "./AutoMovieArchetypeGoal";

/** Public operations for Auto Movie Archetype Basketball Hoop. */
export namespace AutoMovieArchetypeBasketballHoop {
  /**
   * A basketball hoop with a rim bar and backboard surface.
   *
   * The backboard faces +Z at the goal plane and the rim projects toward the
   * court. Mount the board on a wall or stand in the scene.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeBasketballHoop.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBasketballHoop.Affordance,
    AutoMovieArchetypeBasketballHoop.Dimension
  > {
    return createBasketballHoopArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "bar"
    | "board"
    | "height"
    | "mass"
    | "offset"
    | "ring"
    | "thickness"
    | "width";

  /**
   * The affordance ids:
   *
   * - `board`: the backboard's front face, the plane `Z = 0`, centred across the
   *   board and halfway up it. Its `+Y` points out of the face along `+Z` and
   *   its `+X` along the model's `+X`; the contact is the board's `width`
   *   across and its height (`board`) deep.
   * - `rim`: the ring's front, the point farthest from the backboard, a bar a
   *   hand hangs from in a hook grip. Its frame sits on the metal's axis with
   *   `+X` along the tangent there and `+Y` along `+Z`, away from the board.
   *   The bar is one of the ring's 16 straight rods long, and the hand wraps
   *   the metal's diameter (`bar`).
   * - `rimLeft`, `rimRight`: the ring's bars two rods (45 degrees) round from
   *   the front on `+X` and `-X`, where the two hands of a two-hand dunk or
   *   hang hook the ring, 0.33 m apart on a 0.45 m ring; a performer facing
   *   the board has `rimLeft` at the right hand. Each frame sits on the
   *   metal's axis with `+Y` out from the ring's centre and `+X` along the
   *   tangent, and each bar is a rod long, as `rim`.
   * - `rimOpening`: the ring's circular opening a ball scores through, its frame
   *   at the ring's centre on the metal's axis with `+Y` up and its radius the
   *   ring's inside radius.
   */
  export type Affordance =
    | "board"
    | "rim"
    | "rimLeft"
    | "rimRight"
    | "rimOpening";

  /** The identifier and overrides that apply to this profile. */
  export type IParams = Pick<
    AutoMovieArchetypeGoal.IParams,
    | "id"
    | "width"
    | "board"
    | "thickness"
    | "height"
    | "ring"
    | "bar"
    | "offset"
    | "mass"
  >;
}
