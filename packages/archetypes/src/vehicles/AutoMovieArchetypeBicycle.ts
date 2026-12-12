import type {
  IAutoMovieVehicle,
  IAutoMovieVehicleTwoWheel,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BICYCLE_BANDS } from "../internal/vehicle-structures/BICYCLE_BANDS";
import { BICYCLE_CHAINSTAY } from "../internal/vehicle-structures/BICYCLE_CHAINSTAY";
import { BICYCLE_LEAN } from "../internal/vehicle-structures/BICYCLE_LEAN";
import { BICYCLE_PEDAL } from "../internal/vehicle-structures/BICYCLE_PEDAL";
import { BICYCLE_SADDLE } from "../internal/vehicle-structures/BICYCLE_SADDLE";
import { BICYCLE_STEM_RISE } from "../internal/vehicle-structures/BICYCLE_STEM_RISE";
import { BICYCLE_UNITS } from "../internal/vehicle-structures/BICYCLE_UNITS";
import { createBicycleArchetype } from "../internal/vehicle-structures/createBicycleArchetype";
import { vehicleBicycleArchetype } from "../internal/vehicle-structures/vehicleBicycleArchetype";

/** The canonical producer and authoring contract. */
export namespace AutoMovieArchetypeBicycle {
  /**
   * A bicycle: two wheels, a frame, a saddle, handlebars, and a crank with its
   * two pedals.
   *
   * The bicycle stands upright with its bottom bracket over the origin and its
   * front toward `+Z`. The `crank` turns both arms: at travel 0 the left arm
   * (`+X`) points straight up, at top dead centre, and a positive travel pedals
   * forward. Each pedal rides the crank and stays level. The rider sits on the
   * `saddle`, whose height along the seat tube from the bottom bracket is the
   * `saddleHeight` dimension, and holds the two grips.
   *
   * `AutoMovieArchetypeBicycle.vehicle` gives its running gear, which a vehicle
   * law (`AutoMovieMotionVehicle.drive`) rides along a trajectory.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeBicycle.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBicycle.Affordance,
    AutoMovieArchetypeBicycle.Dimension
  > {
    return createBicycleArchetype(params, seed);
  }

  /**
   * The rear axle from the bottom bracket, metres: a typical road chain stay,
   * not read at a source.
   */
  export const CHAINSTAY: number = BICYCLE_CHAINSTAY;

  /**
   * The stem's rise from the steering axis's perpendicular, degrees: the
   * common road stem's -6 degrees, so the stem climbs from the head of the fork
   * to the handlebar at `90 - headAngle + STEM_RISE` degrees above the
   * horizontal (BikeRadar, Bike stems explained,
   * https://www.bikeradar.com/advice/buyers-guides/bike-stems; Syncros RR 2.0
   * road stem, 70 to 130 mm at -6 degrees,
   * https://bike-components.de/en/Syncros/RR-2-0-31-8-Stem-p87132).
   */
  export const STEM_RISE: number = BICYCLE_STEM_RISE;

  /** A saddle's length, metres: typical, not read at a source. */
  export const SADDLE: number = BICYCLE_SADDLE;

  /** A pedal's platform, metres: typical, not read at a source. */
  export const PEDAL: Readonly<IPedal> = BICYCLE_PEDAL;

  /**
   * The affordance ids:
   *
   * - `saddle`: the seat, facing forward.
   * - `leftGrip`, `rightGrip`: the handlebar's grips on `+X` and `-X`, taken from
   *   above.
   * - `crank`: the crank's axle, out of the left side; its travel turns both
   *   arms, positive pedalling forward from the left arm's top dead centre.
   * - `leftPedal`, `rightPedal`: the pedals, riding the crank and staying level.
   * - `frontSpin`, `rearSpin`: wheel travel about their axles, positive rolling
   *   forward.
   */
  export type Affordance =
    | "saddle"
    | "leftGrip"
    | "rightGrip"
    | "crank"
    | "frontSpin"
    | "rearSpin"
    | "leftPedal"
    | "rightPedal";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `wheelDiameter`: a wheel with its tyre.
   * - `headAngle`: the steering axis from the horizontal, degrees. With
   *   `forkOffset`, it sets the front axle, and so the wheelbase, from the
   *   head of the fork, as a frame's own geometry does.
   * - `forkOffset`: the front axle ahead of the steering axis, perpendicular
   *   to it.
   * - `bottomBracket`: the crank axle above the ground.
   * - `crank`: a crank arm's length, axle to pedal spindle.
   * - `stance`: the distance between the two crank arms' outer faces across the
   *   bicycle.
   * - `saddleHeight`: the saddle's top from the bottom bracket's centre along the
   *   seat tube.
   * - `seatAngle`: the seat tube from the horizontal, degrees.
   * - `saddleWidth`: the saddle's width.
   * - `reach`: the handlebar's middle ahead of the saddle's front, the fit's
   *   saddle-to-bar distance.
   * - `stem`: the stem's length, steering axis to handlebar clamp, rising at
   *   `STEM_RISE`.
   * - `handlebarWidth`: end to end.
   * - `gripDiameter`: the bar where the hands hold it.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "wheelDiameter"
    | "headAngle"
    | "forkOffset"
    | "bottomBracket"
    | "crank"
    | "stance"
    | "saddleHeight"
    | "seatAngle"
    | "saddleWidth"
    | "reach"
    | "stem"
    | "handlebarWidth"
    | "gripDiameter"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BICYCLE_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `bicycle` when absent. */
    id?: string;
  }

  /**
   * The band of each free dimension; every one is provisional, read at
   * secondary sources or not at all.
   */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    BICYCLE_BANDS;

  /**
   * The greatest lean, degrees: provisional. No figure for a bicycle was read
   * at a source; the road motorcycle's limit of
   * `AutoMovieArchetypeMotorcycle.LEAN` is taken as the bound a narrower tyre
   * does not exceed.
   */
  export const LEAN: number = BICYCLE_LEAN;

  /**
   * The bicycle's running gear as a vehicle law reads it
   * (`AutoMovieMotionVehicle.drive` over the bicycle's entity): a single-track
   * vehicle leaning into its turns up to `LEAN`, its root at the bottom bracket
   * ahead of the rear tyre's contact by the chain stay's run, both wheels
   * rolling on their spins, and the crank driving the rear wheel through the
   * gear. Its caster is the steering axis's rake from vertical,
   * `90 - headAngle`; the fork is drawn, not articulated, so it steers nothing.
   *
   * @param bicycle The bicycle.
   * @param gears The gears the rider shifts through; the compact road
   *   chainset's 34 teeth on the cassette's 17 when absent, a ratio of 2
   *   (Wikipedia, Bicycle gearing,
   *   https://en.wikipedia.org/wiki/Bicycle_gearing).
   * @returns The bicycle's vehicle sheet.
   */
  export function vehicle(
    bicycle: AutoMovieArchetype<Affordance, Dimension>,
    gears: IAutoMovieVehicle.IGear[] | undefined = undefined,
  ): IAutoMovieVehicleTwoWheel<Affordance> {
    return vehicleBicycleArchetype(bicycle, gears);
  }

  /** A pedal platform's size, the shape of `PEDAL`. */
  export interface IPedal {
    /** The pedal platform's width, metres. */
    width: number;

    /** The pedal platform's depth, metres. */
    depth: number;
  }
}
