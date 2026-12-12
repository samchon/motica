import type { IAutoMovieVehicleTwoWheel } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { MOTORCYCLE_BANDS } from "../internal/vehicle-structures/MOTORCYCLE_BANDS";
import { MOTORCYCLE_FORK } from "../internal/vehicle-structures/MOTORCYCLE_FORK";
import { MOTORCYCLE_LEAN } from "../internal/vehicle-structures/MOTORCYCLE_LEAN";
import { MOTORCYCLE_MODELS } from "../internal/vehicle-structures/MOTORCYCLE_MODELS";
import { MOTORCYCLE_PEG } from "../internal/vehicle-structures/MOTORCYCLE_PEG";
import { MOTORCYCLE_SEAT } from "../internal/vehicle-structures/MOTORCYCLE_SEAT";
import { MOTORCYCLE_UNITS } from "../internal/vehicle-structures/MOTORCYCLE_UNITS";
import { createMotorcycleArchetype } from "../internal/vehicle-structures/createMotorcycleArchetype";
import { vehicleMotorcycleArchetype } from "../internal/vehicle-structures/vehicleMotorcycleArchetype";

/** The canonical producer and authoring contract. */
export namespace AutoMovieArchetypeMotorcycle {
  /**
   * A motorcycle or a step-through scooter.
   *
   * The machine stands upright with the middle of its wheelbase over the origin
   * and its front toward `+Z`. The rider sits on the `seat` and holds the two
   * grips; the feet rest on a motorcycle's two footrests or on a scooter's
   * floorboard.
   *
   * `AutoMovieArchetypeMotorcycle.vehicle` gives its running gear, which a
   * vehicle law (`AutoMovieMotionVehicle.drive`) rides along a trajectory, leaning
   * into the turns.
   *
   * @param params The kind, its read model and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeMotorcycle.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeMotorcycle.Affordance,
    AutoMovieArchetypeMotorcycle.Dimension
  > {
    return createMotorcycleArchetype(params, seed);
  }

  /**
   * The kinds of machine:
   *
   * - `motorcycle`: a motorcycle.
   * - `scooter`: a scooter.
   */
  export type Kind = "motorcycle" | "scooter";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["motorcycle", "scooter"];

  /** The rider's seat, metres across and along: typical, not read at a source. */
  export const SEAT: Readonly<ISeat> = MOTORCYCLE_SEAT;

  /**
   * A foot peg's radius, metres: typical, not read at a source. The peg's top
   * is the footrest height, so its underside stands two radii lower.
   */
  export const PEG: number = MOTORCYCLE_PEG;

  /**
   * The affordance ids:
   *
   * - `seat`: the rider's seat, facing forward.
   * - `leftGrip`, `rightGrip`: the handlebar's grips on `+X` and `-X`.
   * - `leftFootrest`, `rightFootrest`: a motorcycle's foot pegs.
   * - `leftFloorboard`, `rightFloorboard`: two named sole contact points on the
   *   scooter's board.
   * - `floorboard`: a scooter's floor, where both feet rest, open above between
   *   the front shield and the body under the seat.
   */
  export type Affordance =
    | "seat"
    | "leftGrip"
    | "rightGrip"
    | "leftFootrest"
    | "rightFootrest"
    | "floorboard"
    | "leftFloorboard"
    | "rightFloorboard";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `seatHeight`: the seat above the ground.
   * - `wheelbase`: axle to axle.
   * - `width`: the handlebar, end to end.
   * - `wheelDiameter`, `frontWheelDiameter`: the rear and the front wheel with
   *   its tyre.
   * - `gripDiameter`: the bar where the hands hold it.
   * - `footrestHeight`: the foot rests above the ground.
   * - `mass`: kerb mass, kilograms.
   */
  export type Dimension =
    | "seatHeight"
    | "wheelbase"
    | "width"
    | "wheelDiameter"
    | "frontWheelDiameter"
    | "gripDiameter"
    | "footrestHeight"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = MOTORCYCLE_UNITS;

  /**
   * The parameters: the kind, its read model, and any free dimension fixed to a
   * value inside its band.
   */
  export type IParams = IMotorcycleParams | IScooterParams;

  /** A motorcycle with one of its read machines. */
  export interface IMotorcycleParams extends ISharedParams {
    /** Selects the motorcycle. */
    kind: "motorcycle";

    /** The CB500 Hornet or MT-07; drawn from the seed when absent. */
    model?: Exclude<Model, "pcx125">;
  }

  /** A scooter, the PCX125. */
  export interface IScooterParams extends ISharedParams {
    /** Selects the scooter. */
    kind: "scooter";

    /** The PCX125, the scooter's one read machine. */
    model?: "pcx125";
  }

  /**
   * The read machines, each picked whole:
   *
   * - `cb500Hornet`: the Honda CB500 Hornet motorcycle.
   * - `mt07`: the Yamaha MT-07 motorcycle.
   * - `pcx125`: the Honda PCX125 scooter.
   */
  export type Model = "cb500Hornet" | "mt07" | "pcx125";

  /**
   * Each kind's read machines, each whole: its seat height, wheelbase, overall
   * width (taken as the handlebar's), tyres' outer diameters
   * (`AutoMovieArchetypeUnits.tyre`) and kerb or wet mass. The CB500 Hornet at
   * Honda UK's page (the 2026 E-Clutch version: seat 785 mm, wheelbase 1,410,
   * 800 mm wide, 120/70 ZR17 and 160/60 ZR17, 191 kg;
   * https://www.honda.co.uk/motorcycles/range/street/cb500-hornet/specifications-and-price.html);
   * the MT-07 at Yamaha's 2019 factsheet, p. 4 (seat 805 mm, wheel base 1,400,
   * 745 mm wide, 120/70 ZR17 and 180/55 ZR17, wet weight 182 kg;
   * https://cdn2.yamaha-motor.eu/prod/product-assets/2019/MT07/Factsheets/2019-MT07_en.pdf);
   * the PCX125 at Honda UK's page (the 2025 version: seat 763 mm, wheelbase
   * 1,315, 740 mm wide, 110/70-14 and 130/70-13, 134 kg;
   * https://www.honda.co.uk/motorcycles/range/scooter/pcx-125/specifications.html).
   */
  export const MODELS: Readonly<
    Record<
      Kind,
      Readonly<
        Partial<Record<Model, Readonly<Partial<Record<Dimension, number>>>>>
      >
    >
  > = MOTORCYCLE_MODELS;

  /**
   * The band of each dimension no machine's maker states, by kind; the others
   * are the read model's (`MODELS`).
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = MOTORCYCLE_BANDS;

  /**
   * The greatest lean, degrees: about 50 for a rider on the road (Pirelli,
   * https://www.pirelli.com/global/en-ww/road/motorcycles/tyres/passion-for-the-two-wheels-big-challenge-high-performance-tires-49601/).
   */
  export const LEAN: number = MOTORCYCLE_LEAN;

  /**
   * The fork's drawn rake: its top this far above the seat and behind the front
   * axle, metres, picture only, not read at a source.
   */
  export const FORK: Readonly<{ rise: number; back: number }> =
    MOTORCYCLE_FORK;

  /**
   * The machine's running gear as a vehicle law reads it
   * (`AutoMovieMotionVehicle.drive` over the machine's entity): a single-track
   * vehicle leaning into its turns up to `LEAN`, its root centred between the
   * axles. Its wheels are drawn, not articulated, so the sheet names none, and
   * its caster is the drawn fork's rake from vertical, steering nothing.
   *
   * @param machine The motorcycle or scooter.
   * @returns The machine's vehicle sheet.
   */
  export function vehicle(
    machine: AutoMovieArchetype<Affordance, Dimension>,
  ): IAutoMovieVehicleTwoWheel<Affordance> {
    return vehicleMotorcycleArchetype(machine);
  }

  /** The seat's size, the shape of `SEAT`. */
  export interface ISeat {
    /** The seat's width across the machine, metres. */
    width: number;

    /** The seat's depth along the machine, metres. */
    depth: number;
  }

  /**
   * The parameters a motorcycle and a scooter share: the kind, model and id,
   * and an override for any of the machine's dimensions, in that dimension's
   * unit. An override out of its band is refused, and each dimension left out
   * comes from the chosen model or is drawn from the seed.
   */
  interface ISharedParams extends Partial<Record<Dimension, number>> {
    /** Which machine. */
    kind: Kind;

    /** Which read model of the kind; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `motorcycle` when absent. */
    id?: string;
  }
}
