import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { ROWING_MACHINE_BANDS } from "../internal/training-apparatus/ROWING_MACHINE_BANDS";
import { ROWING_MACHINE_GRIP } from "../internal/training-apparatus/ROWING_MACHINE_GRIP";
import { ROWING_MACHINE_LEGS } from "../internal/training-apparatus/ROWING_MACHINE_LEGS";
import { ROWING_MACHINE_PLATE } from "../internal/training-apparatus/ROWING_MACHINE_PLATE";
import { ROWING_MACHINE_RAIL } from "../internal/training-apparatus/ROWING_MACHINE_RAIL";
import { ROWING_MACHINE_REACH } from "../internal/training-apparatus/ROWING_MACHINE_REACH";
import { ROWING_MACHINE_SEAT } from "../internal/training-apparatus/ROWING_MACHINE_SEAT";
import { ROWING_MACHINE_TILT } from "../internal/training-apparatus/ROWING_MACHINE_TILT";
import { ROWING_MACHINE_UNITS } from "../internal/training-apparatus/ROWING_MACHINE_UNITS";
import { createRowingMachineArchetype } from "../internal/training-apparatus/createRowingMachineArchetype";

/** Constructs the rowing machine archetype from its recipe. */
export namespace AutoMovieArchetypeRowingMachine {
  /**
   * A rowing machine (an ergometer): a monorail with a sliding seat, a flywheel
   * at the front, two foot stretchers and a handle on its chain.
   *
   * The rail runs along `Z` centred over the origin, its front (the flywheel's
   * end) toward `+Z`, so the rower sits facing `+Z`. `seat` is the seat at its
   * catch-most place near the feet, `+Z` the way the rower faces; `handle` the
   * bar the hands pull, along `X` in front of the stretchers at rest on its
   * hook; `leftFoot` and `rightFoot` the stretchers' plates, tilted back toward
   * the rower. The seat and the handle travel toward `-Z` through separate
   * sliders. Both grip sites move with the handle.
   *
   * @param params The legs and any dimension the author fixes.
   * @param seed The seed that draws the legs when they are not given and every
   *   dimension left free inside its band; absent, the standard legs and the
   *   middle of each band.
   * @returns The admitted model or the independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeRowingMachine.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRowingMachine.Affordance,
    AutoMovieArchetypeRowingMachine.Dimension
  > {
    return createRowingMachineArchetype(params, seed);
  }

  /** The rail's section, metres: an estimate. */
  export const RAIL: number = ROWING_MACHINE_RAIL;

  /** The seat's width, depth and thickness, metres: estimates. */
  export const SEAT: Readonly<ISeat> = ROWING_MACHINE_SEAT;

  /**
   * The seat's front from the rail's front end at the catch, metres: an
   * estimate.
   */
  export const REACH: number = ROWING_MACHINE_REACH;

  /** Each stretcher plate's width and height, metres: estimates. */
  export const PLATE: Readonly<IPlate> = ROWING_MACHINE_PLATE;

  /**
   * The stretchers' tilt back from upright toward the rower, degrees: an
   * estimate.
   */
  export const TILT: number = ROWING_MACHINE_TILT;

  /** The handle's diameter, metres: an estimate. */
  export const GRIP: number = ROWING_MACHINE_GRIP;

  /**
   * The affordance ids:
   *
   * - `seat`: the seat at the catch, `+Z` the way the rower faces.
   * - `handle`: the handle, a bar along `X` taken from the rower's side.
   * - `leftFoot`, `rightFoot`: the stretchers' plates, `+Y` out toward the soles.
   */
  export type Affordance =
    | "seat" | "seatTravel" | "handle" | "handleTravel"
    | "leftGrip" | "rightGrip" | "leftFoot" | "rightFoot";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `seatHeight`: the seat's top above the floor.
   * - `length`: the rail's.
   * - `width`: the feet's.
   * - `handleWidth`: the handle's.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "seatHeight"
    | "length"
    | "width"
    | "handleWidth"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = ROWING_MACHINE_UNITS;

  /** Concept2's legs. */
  export type Legs = "standard" | "tall";

  /**
   * Each legs' seat height and mass, metres and kilograms, the default first:
   * Concept2's "14 in (36 cm) from the floor on the standard legs and 20 in (51
   * cm) on the tall legs", "57 lb on the standard legs, 68 lb on the tall legs"
   * (at the address `CONCEPT2` gives).
   */
  export const LEGS: Readonly<
    Record<Legs, Readonly<Partial<Record<Dimension, number>>>>
  > = ROWING_MACHINE_LEGS;

  /**
   * The parameters: the legs, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "seatHeight" | "mass">, number>
  > {
    /** Concept2's legs; drawn from the seed when absent. */
    legs?: Legs;

    /** The model's id, unique in a scene; `rowingMachine` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "seatHeight" | "mass">, IAutoMovieArchetypeBand>
  > = ROWING_MACHINE_BANDS;

  /** The sliding seat's size, the shape of `SEAT`. */
  export interface ISeat {
    /** The seat's width, metres. */
    width: number;

    /** The seat's depth, metres. */
    depth: number;

    /** The seat's thickness, metres. */
    thick: number;
  }

  /** A foot stretcher plate's size, the shape of `PLATE`. */
  export interface IPlate {
    /** Each stretcher plate's width, metres. */
    width: number;

    /** Each stretcher plate's height, metres. */
    height: number;
  }
}
