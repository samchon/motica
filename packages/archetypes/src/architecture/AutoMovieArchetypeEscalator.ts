import type {
  AutoMovieHumanSide,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { ESCALATOR_BANDS } from "../internal/passenger-conveyance/ESCALATOR_BANDS";
import { ESCALATOR_UNITS } from "../internal/passenger-conveyance/ESCALATOR_UNITS";
import { climbEscalatorArchetype } from "../internal/passenger-conveyance/climbEscalatorArchetype";
import { createEscalatorArchetype } from "../internal/passenger-conveyance/createEscalatorArchetype";
import { profileEscalatorArchetype } from "../internal/passenger-conveyance/profileEscalatorArchetype";
import { rideEscalatorArchetype } from "../internal/passenger-conveyance/rideEscalatorArchetype";
import { stationEscalatorArchetype } from "../internal/passenger-conveyance/stationEscalatorArchetype";
import { treadEscalatorArchetype } from "../internal/passenger-conveyance/treadEscalatorArchetype";

/**
 * Creates a deterministic escalator fixture and exposes its construction
 * parameters.
 */
export namespace AutoMovieArchetypeEscalator {
  /**
   * An escalator between two floors: a lower landing at `y = 0` before the
   * lower comb, horizontal steps, a lower transition curve, the inclined run,
   * an upper transition curve, horizontal steps and the upper comb with its
   * landing at `y = rise`.
   *
   * The lower comb line lies across `x` at `z = 0` and the step band rises
   * toward `+Z`. The model draws the fixed structure: landing plates, the step
   * band's coarse top surface and the two handrails. The steps that move are a
   * separate rigid model, `AutoMovieArchetypeEscalator.tread`, placed along the
   * step band by `AutoMovieArchetypeEscalator.station` on the ride's clock
   * (`AutoMovieArchetypeEscalator.ride`).
   *
   * The rated speed and inclination are KONE's offered values. EN 115-1 allows
   * 35 degrees only up to a 6 m rise at 0.5 m/s, and a speed above 0.5 m/s only
   * up to 30 degrees. The speed and rise set the number of horizontal steps and
   * the transition radii by EN 115-1 as KONE states it.
   *
   * @param params Fixed dimensions, the inclination and the rated speed.
   * @param seed The seed for any unfixed dimension.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeEscalator.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeEscalator.Affordance,
    AutoMovieArchetypeEscalator.Dimension
  > {
    return createEscalatorArchetype(params, seed);
  }

  /* The escalator's dimensions, rated speed, step-band profile and moving tread. */
  /**
   * The affordance ids. The steps rise toward `+Z` from the lower comb at `Z =
   * 0`:
   *
   * - `lowerLanding`: the fixed floor plate before the lower comb, an unrotated
   *   surface frame at `y = 0` with `+Y` up, the step band's `width` across and
   *   1 m deep along `-Z`, where a rider waits and steps on.
   * - `upperLanding`: the fixed floor plate past the upper comb at `y = rise`,
   *   the same `width` across and 1 m deep along `+Z`, where a rider steps
   *   off.
   * - `leftHandrail`, `rightHandrail`: the handrails on `+X` and `-X`, 0.1 m
   *   outside the steps' edges at the `handrail` height, along the lower
   *   horizontal run of steps. Each is a handle a hand grips in a power grip
   *   round its 80 mm, framed at the run's middle with `+Y` up and `+X` along
   *   `+Z`, the run's length long; any turn about it is the same grasp.
   */
  export type Affordance =
    | "lowerLanding"
    | "upperLanding"
    | "leftHandrail"
    | "rightHandrail";

  /** The dimensions drawn from bands. */
  export type Drawn = "rise" | "width" | "handrail" | "mass";

  /**
   * All recorded dimensions: the drawn ones and those derived from the rated
   * speed and inclination.
   */
  export type Dimension =
    | Drawn
    | "incline"
    | "speed"
    | "level"
    | "upperRadius"
    | "lowerRadius";

  /**
   * A moving tread's affordance ids, in the tread's own frame, which the ride
   * carries along the step band:
   *
   * - `tread`: the step's top at the origin, an unrotated surface frame with `+Y`
   *   up, the step band's width across and one 0.4 m step pitch deep, where a
   *   rider stands.
   * - `leftRail`, `rightRail`: the stretch of handrail beside the step on `+X`
   *   and `-X`, 0.1 m outside its edges at the handrail's height, that moves
   *   with it. Each is a handle a hand grips in a power grip round its 80 mm,
   *   one step pitch long, with `+Y` up and `+X` along `+Z`.
   */
  export type TreadAffordance = "tread" | "leftRail" | "rightRail";

  /** A moving tread's width and depth in metres and mass in kilograms. */
  export type TreadDimension = "width" | "depth" | "mass";

  /** KONE's offered inclinations, degrees (KONE 5.5). */
  export type Incline = 27.3 | 30 | 35;

  /** KONE's offered rated speeds, m/s (KONE 5.4). */
  export type Speed = 0.5 | 0.65 | 0.75;

  /** The dimensions an author fixes, the inclination and the rated speed. */
  export interface IParams extends Partial<Record<Drawn, number>> {
    /** The scene's model identifier, `escalator` when omitted. */
    id?: string;

    /** Inclination in degrees; 30 when absent. */
    incline?: Incline;

    /** Rated step band speed in m/s; 0.5 when absent. */
    speed?: Speed;
  }

  /** Units recorded in the model's draw provenance. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = ESCALATOR_UNITS;

  /** The drawn dimensions' bands. */
  export const BANDS: Readonly<Record<Drawn, IAutoMovieArchetypeBand>> =
    ESCALATOR_BANDS;

  /**
   * The step band in the escalator's frame: metres along the band from the
   * lower comb to each transition and to the upper comb.
   */
  export interface IProfile {
    /** Step pitch along the band, metres. */
    pitch: number;

    /** Inclination, radians. */
    angle: number;

    /** Horizontal run at each landing, metres. */
    flat: number;

    /** Lower transition radius, metres. */
    lower: number;

    /** Upper transition radius, metres. */
    upper: number;

    /** Straight inclined run, metres. */
    straight: number;

    /** Band length from comb to comb, metres. */
    length: number;

    /** Rise between the landings, metres. */
    rise: number;

    /** Rated step band speed, m/s. */
    speed: number;

    /** Handrail height above the step nose line, metres. */
    handrail: number;

    /**
     * Lateral distance of each handrail centre from the band's centreline,
     * metres.
     */
    rail: number;
  }

  /**
   * Derive the step band from an escalator's recorded dimensions.
   *
   * @param escalator The escalator, or its recorded dimensions.
   * @returns The band's lengths in metres.
   * The failure reports these input findings. When the rise is too low for both
   *   transitions.
   */
  export function profile(
    escalator: Pick<AutoMovieArchetype<Affordance, Dimension>, "dimensions">,
  ): AutoMovieArchetype.IAdmission<IProfile> {
    return profileEscalatorArchetype(escalator);
  }

  /**
   * The tread centre at a station along the band, in the escalator's frame. A
   * tread stays level. A step that passes either comb turns down under the
   * landing toward its return run: the model takes it straight down below the
   * comb, so no tread surface lies on a landing.
   *
   * @param band The step band.
   * @param s Metres along the band from the lower comb.
   * @returns The tread's top centre, metres.
   */
  export function station(band: IProfile, s: number): IAutoMovieVector3 {
    return stationEscalatorArchetype(band, s);
  }

  /**
   * One moving step as its own rigid model: a tread one pitch deep whose
   * `tread` surface lies at its local origin, the point `station` places, with
   * the handrail grip point above it on each side. The handrail moves with the
   * steps, so the grip keeps this offset; along the transition curves the real
   * handrail runs at its own radius, which this coarse offset does not follow.
   *
   * @param escalator The escalator whose width and pitch the tread takes.
   * @returns The tread model.
   */
  export function tread(
    escalator: Pick<AutoMovieArchetype<Affordance, Dimension>, "dimensions">,
  ): AutoMovieArchetype<TreadAffordance, TreadDimension> {
    return treadEscalatorArchetype(escalator);
  }

  /* The escalator's ride and its contract. */
  /**
   * An escalator running at its rated speed in one direction, read on the
   * ride's clock: second 0 is when each named station holds its tread.
   *
   * Every tread moves along the step band
   * (`AutoMovieArchetypeEscalator.station`) at the rated speed and stays level.
   * On the straight incline all treads move together, so the inclined flight is
   * one rigid frame translating along the incline, which a climb on the moving
   * steps reads. Each handrail moves at the step band's speed, as EN 115-1
   * couples them, at the handrail height above the tread under it.
   *
   * @param escalator The installed escalator.
   * @param placement Its world placement.
   * @param direction The running direction: `up` moves treads from the lower
   *   comb to the upper comb.
   * @returns The tread, flight and handrail frames on the ride's clock.
   */
  export function ride(
    escalator: AutoMovieArchetype<
      AutoMovieArchetypeEscalator.Affordance,
      AutoMovieArchetypeEscalator.Dimension
    >,
    placement: IAutoMovieTransform,
    direction: AutoMovieArchetypeEscalator.RideDirection,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEscalator.IRideResult> {
    return rideEscalatorArchetype(escalator, placement, direction);
  }

  /** The running direction. */
  export type RideDirection = "up" | "down";
  /** One running escalator's readers. */
  export interface IRideResult {
    /** The step band of the escalator. */
    profile: AutoMovieArchetypeEscalator.IProfile;
    /** The running direction. */
    direction: RideDirection;
    /**
     * The tread that holds `station` metres along the band at second 0, at a
     * ride second.
     *
     * @param station Metres along the band from the lower comb at second 0.
     * @param t Ride second.
     * @returns The level tread's top centre in the world.
     */
    tread(station: number, t: number): IAutoMovieTransform;
    /**
     * The straight inclined flight as one rigid frame, identity placement at
     * second 0.
     *
     * @param t Ride second.
     * @returns The flight's world frame.
     */
    flight(t: number): IAutoMovieTransform;
    /**
     * The handrail point above the tread at `station` at second 0.
     *
     * @param side The handrail's side of the band, facing `+Z`.
     * @param station Metres along the band at second 0.
     * @param t Ride second.
     * @returns The handrail point in the world.
     */
    handrail(
      side: AutoMovieHumanSide,
      station: number,
      t: number,
    ): IAutoMovieTransform;
  }
  /**
   * The moving flight a climb in `heading` reads, refused against the running
   * direction unless the author asks for it.
   *
   * @param ride The running escalator.
   * @param heading The climb's direction on the steps.
   * @param against Whether the author stages walking against the steps.
   * @returns The flight's world frame on the ride's clock.
   * The failure reports these input findings. When the climb runs against the steps
   *   and `against` is not set.
   */
  export function climb(
    ride: IRideResult,
    heading: RideDirection,
    against?: boolean,
  ): AutoMovieArchetype.IAdmission<(t: number) => IAutoMovieTransform> {
    return climbEscalatorArchetype(ride, heading, against);
  }
}
