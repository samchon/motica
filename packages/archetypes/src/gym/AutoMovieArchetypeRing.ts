import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { RING_APRON } from "../internal/suspended-apparatus/RING_APRON";
import { RING_BANDS } from "../internal/suspended-apparatus/RING_BANDS";
import { RING_LEVELS } from "../internal/suspended-apparatus/RING_LEVELS";
import { RING_POST } from "../internal/suspended-apparatus/RING_POST";
import { RING_ROPE } from "../internal/suspended-apparatus/RING_ROPE";
import { RING_ROPES } from "../internal/suspended-apparatus/RING_ROPES";
import { RING_UNITS } from "../internal/suspended-apparatus/RING_UNITS";
import { createRingArchetype } from "../internal/suspended-apparatus/createRingArchetype";

/** A roped training ring with a canvas and named corner contacts. */
export namespace AutoMovieArchetypeRing {
  /**
   * A boxing or kickboxing ring: a square raised platform with a corner post at
   * each corner and ropes along its four sides.
   *
   * The platform stands on the floor centred over the origin, its square along
   * `X` and `Z`. `canvas` is the floor inside the ropes; each side's top rope
   * (`northRope` along `+Z`'s side, `southRope`, `eastRope` along `+X`'s,
   * `westRope`) is a bar a fighter leans on or a hand takes, its `+Y` toward
   * the ring's middle; `corner<n>` is the top of each post, counted round from
   * `+X +Z`.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeRing.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRing.Affordance,
    AutoMovieArchetypeRing.Dimension
  > {
    return createRingArchetype(params, seed);
  }

  /** The apron beyond the ropes on each side, metres: the AIBA guide's 85 cm. */
  export const APRON: number = RING_APRON;

  /** The posts' diameter, metres: an estimate. */
  export const POST: number = RING_POST;

  /** The ropes' thickness, metres: the AIBA guide's 4 cm, without the cover. */
  export const ROPE: number = RING_ROPE;

  /** The ropes on each side: the AIBA guide's four. */
  export const ROPES: number = RING_ROPES;

  /**
   * The ropes' heights above the canvas, metres: the AIBA guide's 40, 70, 100
   * and 130 cm, scaled with the drawn top rope.
   */
  export const LEVELS: readonly number[] = RING_LEVELS;

  /**
   * The affordance ids:
   *
   * - `canvas`: the floor inside the ropes, facing up.
   * - `northRope`, `southRope`, `eastRope`, `westRope`: each side's top rope, a
   *   bar, `+Y` toward the middle.
   * - `corner1` to `corner4`: the posts' tops, counted round from `+X +Z`.
   */
  export type Affordance =
    | "canvas"
    | "northRope"
    | "southRope"
    | "eastRope"
    | "westRope"
    | "corner1"
    | "corner2"
    | "corner3"
    | "corner4";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `size`: the square inside the ropes.
   * - `platform`: the canvas's height above the floor.
   * - `topRope`: the top rope above the canvas.
   * - `mass`: kilograms.
   */
  export type Dimension = "size" | "platform" | "topRope" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = RING_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `ring` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    RING_BANDS;
}
