import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { EXERCISE_BIKE_BANDS } from "../internal/training-apparatus/EXERCISE_BIKE_BANDS";
import { EXERCISE_BIKE_BRACKET } from "../internal/training-apparatus/EXERCISE_BIKE_BRACKET";
import { EXERCISE_BIKE_FOOTPRINT } from "../internal/training-apparatus/EXERCISE_BIKE_FOOTPRINT";
import { EXERCISE_BIKE_GRIP } from "../internal/training-apparatus/EXERCISE_BIKE_GRIP";
import { EXERCISE_BIKE_PEDAL } from "../internal/training-apparatus/EXERCISE_BIKE_PEDAL";
import { EXERCISE_BIKE_REACH } from "../internal/training-apparatus/EXERCISE_BIKE_REACH";
import { EXERCISE_BIKE_SADDLE } from "../internal/training-apparatus/EXERCISE_BIKE_SADDLE";
import { EXERCISE_BIKE_SETBACK } from "../internal/training-apparatus/EXERCISE_BIKE_SETBACK";
import { EXERCISE_BIKE_STANCE } from "../internal/training-apparatus/EXERCISE_BIKE_STANCE";
import { EXERCISE_BIKE_TUBE } from "../internal/training-apparatus/EXERCISE_BIKE_TUBE";
import { EXERCISE_BIKE_UNITS } from "../internal/training-apparatus/EXERCISE_BIKE_UNITS";
import { createExerciseBikeArchetype } from "../internal/training-apparatus/createExerciseBikeArchetype";

/** Constructs the exercise bike archetype from its recipe. */
export namespace AutoMovieArchetypeExerciseBike {
  /**
   * A stationary exercise bike (an indoor cycle): a frame on a floor base with
   * a saddle, a handlebar, a crank and two pedals.
   *
   * It stands with its bottom bracket over the origin and its front toward
   * `+Z`, the rider facing `+Z`. The `crank` turns both arms, the left one
   * (`+X`) straight up at rest and a positive travel pedalling forward; each
   * pedal rides it and stays level. The rider sits astride the `saddle`, behind
   * and above the bracket, and holds `leftGrip` and `rightGrip` at the
   * handlebar's ends.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeExerciseBike.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeExerciseBike.Affordance,
    AutoMovieArchetypeExerciseBike.Dimension
  > {
    return createExerciseBikeArchetype(params, seed);
  }

  /**
   * The floor footprint, metres: the Peloton Bike's 120 x 60 cm (see the
   * source).
   */
  export const FOOTPRINT: Readonly<IFootprint> = EXERCISE_BIKE_FOOTPRINT;

  /** The bottom bracket's height above the floor, metres: an estimate. */
  export const BRACKET: number = EXERCISE_BIKE_BRACKET;

  /** The posts' radius, metres: an estimate. */
  export const TUBE: number = EXERCISE_BIKE_TUBE;

  /** The saddle behind the bracket, metres: an estimate. */
  export const SETBACK: number = EXERCISE_BIKE_SETBACK;

  /** The handlebar ahead of the bracket, metres: an estimate. */
  export const REACH: number = EXERCISE_BIKE_REACH;

  /** The saddle's length, metres: an estimate. */
  export const SADDLE: number = EXERCISE_BIKE_SADDLE;

  /** The handlebar's diameter, metres: an estimate. */
  export const GRIP: number = EXERCISE_BIKE_GRIP;

  /** The pedals' stance, metres: an estimate. */
  export const STANCE: number = EXERCISE_BIKE_STANCE;

  /** Each pedal's plate, metres: as `AutoMovieArchetypeBicycle`'s. */
  export const PEDAL: Readonly<IPedal> = EXERCISE_BIKE_PEDAL;

  /**
   * The affordance ids:
   *
   * - `saddle`: the saddle, sat astride, `+Z` the way the rider faces.
   * - `leftGrip`, `rightGrip`: the handlebar's ends, taken from above.
   * - `crank`: the crank's axle, out of the left side.
   * - `leftPedal`, `rightPedal`: the pedals, riding the crank.
   */
  export type Affordance =
    | "saddle"
    | "leftGrip"
    | "rightGrip"
    | "crank"
    | "leftPedal"
    | "rightPedal";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `saddleHeight`: the saddle's top above the floor.
   * - `handlebarHeight`: the handlebar's axis above the floor.
   * - `handlebarWidth`: end to end.
   * - `saddleWidth`: the saddle's.
   * - `crank`: the arm's length.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "saddleHeight"
    | "handlebarHeight"
    | "handlebarWidth"
    | "saddleWidth"
    | "crank"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = EXERCISE_BIKE_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `exerciseBike` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    EXERCISE_BIKE_BANDS;

  /** The bike's floor footprint, the shape of `FOOTPRINT`. */
  export interface IFootprint {
    /** Floor length along the bike, metres. */
    length: number;

    /** Floor width across the bike, metres. */
    width: number;
  }

  /** A pedal plate's size, the shape of `PEDAL`. */
  export interface IPedal {
    /** The pedal plate's width, metres. */
    width: number;

    /** The pedal plate's depth, metres. */
    depth: number;
  }
}
