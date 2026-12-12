import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { PRAM_BANDS } from "../internal/vehicle-structures/PRAM_BANDS";
import { PRAM_CLEARANCE } from "../internal/vehicle-structures/PRAM_CLEARANCE";
import { PRAM_DEPTH } from "../internal/vehicle-structures/PRAM_DEPTH";
import { PRAM_FLOOR } from "../internal/vehicle-structures/PRAM_FLOOR";
import { PRAM_GRIP } from "../internal/vehicle-structures/PRAM_GRIP";
import { PRAM_REACH } from "../internal/vehicle-structures/PRAM_REACH";
import { PRAM_UNITS } from "../internal/vehicle-structures/PRAM_UNITS";
import { PRAM_WHEEL } from "../internal/vehicle-structures/PRAM_WHEEL";
import { createPramArchetype } from "../internal/vehicle-structures/createPramArchetype";

/** Constructs the pram archetype from its recipe. */
export namespace AutoMovieArchetypePram {
  /**
   * A pram (a baby carriage): a bassinet on a four-wheeled chassis, pushed by a
   * bar at its back.
   *
   * It stands on the floor with its front toward `+Z` and the person pushing it
   * behind at `-Z`, as `AutoMovieArchetypeCart`'s trolley does. `handle` is the
   * push bar across its back, taken from above along `+X`; `bassinet` the
   * bassinet's floor, where a baby lies.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypePram.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePram.Affordance,
    AutoMovieArchetypePram.Dimension
  > {
    return createPramArchetype(params, seed);
  }

  /**
   * The wheels' radii, metres: the Bugaboo Fox 5's 8.5 in front and 12 in rear
   * wheels.
   */
  export const WHEEL: Readonly<IWheel> = PRAM_WHEEL;

  /** The bassinet's underside above the wheels' tops, metres: an estimate. */
  export const CLEARANCE: number = PRAM_CLEARANCE;

  /** The bassinet's depth, metres: an estimate. */
  export const DEPTH: number = PRAM_DEPTH;

  /** The bassinet's floor above its underside, metres: an estimate. */
  export const FLOOR: number = PRAM_FLOOR;

  /** The push bar behind the bassinet's back, metres: an estimate. */
  export const REACH: number = PRAM_REACH;

  /** The push bar's and rods' diameter, metres: an estimate. */
  export const GRIP: number = PRAM_GRIP;

  /**
   * The affordance ids:
   *
   * - `handle`: the push bar across the back, taken from above along `+X`.
   * - `bassinet`: the bassinet's floor, facing up.
   */
  export type Affordance = "handle" | "bassinet";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: from the push bar to the front wheels, the whole pram.
   * - `width`: the chassis', wheel to wheel.
   * - `handleHeight`: the push bar's axis above the floor.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "width" | "handleHeight" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = PRAM_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `pram` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    PRAM_BANDS;

  /** The front and rear wheel radii, the shape of `WHEEL`. */
  export interface IWheel {
    /** Each front wheel's radius, metres. */
    front: number;

    /** Each rear wheel's radius, metres. */
    rear: number;
  }
}
