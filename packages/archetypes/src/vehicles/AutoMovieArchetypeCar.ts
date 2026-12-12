import type { IAutoMovieVehicleAckermann } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CAR_BANDS } from "../internal/road-vehicle-geometry/CAR_BANDS";
import { CAR_RECIPE_BALL } from "../internal/road-vehicle-geometry/CAR_RECIPE_BALL";
import { CAR_RECIPE_BELT } from "../internal/road-vehicle-geometry/CAR_RECIPE_BELT";
import { CAR_RECIPE_DOOR_AXLE } from "../internal/road-vehicle-geometry/CAR_RECIPE_DOOR_AXLE";
import { CAR_RECIPE_DOOR_LEAD } from "../internal/road-vehicle-geometry/CAR_RECIPE_DOOR_LEAD";
import { CAR_RECIPE_DOOR_SPAN } from "../internal/road-vehicle-geometry/CAR_RECIPE_DOOR_SPAN";
import { CAR_RECIPE_FLOOR } from "../internal/road-vehicle-geometry/CAR_RECIPE_FLOOR";
import { CAR_RECIPE_FOOT } from "../internal/road-vehicle-geometry/CAR_RECIPE_FOOT";
import { CAR_RECIPE_HANDLE } from "../internal/road-vehicle-geometry/CAR_RECIPE_HANDLE";
import { CAR_RECIPE_HIP } from "../internal/road-vehicle-geometry/CAR_RECIPE_HIP";
import { CAR_RECIPE_KINDS } from "../internal/road-vehicle-geometry/CAR_RECIPE_KINDS";
import { CAR_RECIPE_OCCUPANT } from "../internal/road-vehicle-geometry/CAR_RECIPE_OCCUPANT";
import { CAR_RECIPE_OVERHANG } from "../internal/road-vehicle-geometry/CAR_RECIPE_OVERHANG";
import { CAR_RECIPE_PILLAR_SGRP } from "../internal/road-vehicle-geometry/CAR_RECIPE_PILLAR_SGRP";
import { CAR_RECIPE_REAR_DOOR } from "../internal/road-vehicle-geometry/CAR_RECIPE_REAR_DOOR";
import { CAR_RECIPE_REAR_SGRP } from "../internal/road-vehicle-geometry/CAR_RECIPE_REAR_SGRP";
import { CAR_RECIPE_ROCKER } from "../internal/road-vehicle-geometry/CAR_RECIPE_ROCKER";
import { CAR_RECIPE_STEER_STEP } from "../internal/road-vehicle-geometry/CAR_RECIPE_STEER_STEP";
import { CAR_RECIPE_TAILGATE } from "../internal/road-vehicle-geometry/CAR_RECIPE_TAILGATE";
import { CAR_RECIPE_UNITS } from "../internal/road-vehicle-geometry/CAR_RECIPE_UNITS";
import { CAR_RECIPE_WHEEL_AFT } from "../internal/road-vehicle-geometry/CAR_RECIPE_WHEEL_AFT";
import { CAR_RECIPE_WHEEL_HEIGHT } from "../internal/road-vehicle-geometry/CAR_RECIPE_WHEEL_HEIGHT";
import { CAR_RECIPE_WINDOW } from "../internal/road-vehicle-geometry/CAR_RECIPE_WINDOW";
import type { CarAffordance } from "../internal/road-vehicle-geometry/CarAffordance";
import type { CarDimension } from "../internal/road-vehicle-geometry/CarDimension";
import { ackermannCarRecipe } from "../internal/road-vehicle-geometry/ackermannCarRecipe";
import { createCarArchetype } from "../internal/road-vehicle-geometry/createCarArchetype";
import { pedalPlaneCarRecipe } from "../internal/road-vehicle-geometry/pedalPlaneCarRecipe";
import { seatAftCarRecipe } from "../internal/road-vehicle-geometry/seatAftCarRecipe";
import { vehicleCarArchetype } from "../internal/road-vehicle-geometry/vehicleCarArchetype";

/** The canonical producer and authoring contract for cars. */
export namespace AutoMovieArchetypeCar {
  /**
   * Builds a car: a sedan, hatchback, panel van or crew-cab pickup, with doors,
   * windows, a bonnet and a boot, tailgate or sliding door that open, reclining
   * seats, the driver's controls, and road wheels that steer and spin.
   *
   * The car stands on its wheels with the middle of its wheelbase over the
   * origin, its front toward `+Z`. The driver sits on the side `drive` names;
   * `left` is `+X`. Its affordances include the doors and openings, windows and
   * openings, reclining seats, controls, bonnet and class-specific cargo area.
   * `AutoMovieArchetypeCar.vehicle` gives the running gear that a vehicle law
   * (`AutoMovieMotionVehicle.drive`) steers and rolls along a trajectory.
   * The gait lexicon's `getIn` stages entry by a front door; its `getOut`
   * stages exit from the rear bench through an already-open adjacent rear door. Rear-door entry, sliding doors and
   * tailgates serve static staging.
   *
   * @param params The class, its read model and tyre, the driving side and any
   *   dimension the author fixes.
   * @param seed The seed that picks the model and its tyre and draws every
   *   dimension left free inside its band; absent, the first model and tyre,
   *   and each dimension the middle of its band.
   * @returns The car or independent findings for its model, tyre, driving side
   *   and authored dimensions.
   */
  export function create(
    params: AutoMovieArchetypeCar.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCar.Affordance,
    AutoMovieArchetypeCar.Dimension
  > {
    return createCarArchetype(params, seed);
  }

  /**
   * The classes of car: a `sedan`, a `hatchback`, a `van` with a sliding side
   * door and a `pickup` with a bed.
   */
  export type Kind = "sedan" | "hatchback" | "van" | "pickup";

  /** Every class, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = CAR_RECIPE_KINDS;

  /**
   * The cabin floor (the heel's rest) above the ground of a sedan, a hatchback
   * and a pickup, metres, a provisional value: 0.30 m, a typical floor, not
   * read at a source. It fixes only the interior's height above the ground: the
   * seat height (SAE J1100's H30), SAE J1516, L6 and H17 fix everything above
   * it, and the doors' openings start at it. What is read bounds it: it lies
   * above the rocker's lower edge (`ROCKER`, 176 mm) and so above the 128 to
   * 146 mm ground clearance of the two Honda hatchbacks (Honda Jazz Hybrid and
   * Civic Hybrid specifications), and below the belt line (`ROCKER` plus
   * `BELT`, 921 mm). The source to read is J1100's H5 of a named sedan less its
   * H30 (SAE 2021-36-0030; the Ergonomics 2012 vehicle ingress and egress
   * study, https://doi.org/10.1080/00140139.2012.722694; UMTRI's ingress,
   * egress and seating studies). A van's floor is its measured side step.
   */
  export const FLOOR: number = CAR_RECIPE_FLOOR;

  /**
   * The rocker panel's lower edge above the ground at the middle pillar,
   * metres: 176 mm, the 2018 Honda Accord 1.5T LX's sill height at the
   * B-pillar, measured from the ground to the body's lower edge (NHTSA side
   * impact report M20185302, data sheet 10, p. 21,
   * https://nrd-static.nhtsa.dot.gov/reports/vehdb/v10000/v10100/v10193R001.pdf).
   */
  export const ROCKER: number = CAR_RECIPE_ROCKER;

  /**
   * The belt line, the doors' top edge and the side windows' bottom, above the
   * rocker's lower edge at the middle pillar, metres: 745 mm, the same report's
   * sill height to window bottom sill (data sheet 10). A pickup's belt line is
   * its bed's rail.
   */
  export const BELT: number = CAR_RECIPE_BELT;

  /**
   * The side windows' opening above the belt line, metres: 413 mm, the same
   * report's front window opening (data sheet 10).
   */
  export const WINDOW: number = CAR_RECIPE_WINDOW;

  /**
   * The front overhang's share of the length beyond the wheelbase: 0.457, the
   * same report's front axle to the front of the car (941 mm) over its length
   * (4889 mm) less its wheelbase (2830 mm) (data sheet 10).
   */
  export const OVERHANG: number = CAR_RECIPE_OVERHANG;

  /**
   * The front door's lower leading edge behind the front axle, metres: 578.6
   * mm. The 2023 Honda Accord LX's front axle lies 3992.1 mm ahead of its rear
   * bumper: its 2835 mm wheelbase plus the rear overhang that `OVERHANG` leaves
   * of its 4966 mm length. Its doors' lower leading edges average 3413.5 mm
   * ahead of the same bumper (NHTSA NCAP report NCAP-MGA-23-030, data sheets 1
   * and 12, pp. 6 and 21,
   * https://nrd-static.nhtsa.dot.gov/reports/vehdb/v10000/v15000/v15005R001.pdf).
   */
  export const DOOR_AXLE: number = CAR_RECIPE_DOOR_AXLE;

  /**
   * The front door's lower leading edge aft of the firewall, metres: 390.5 mm,
   * the 2023 report's firewall (3804) less the mean of its doors' lower leading
   * edges (3409 and 3418) (data sheet 12).
   */
  export const DOOR_LEAD: number = CAR_RECIPE_DOOR_LEAD;

  /**
   * The front door's length at its foot, metres: 1155 mm, the same report's
   * mean lower leading edge (3413.5) less its mean lower trailing edge (2258.5)
   * (data sheet 12).
   */
  export const DOOR_SPAN: number = CAR_RECIPE_DOOR_SPAN;

  /**
   * The driver's seating reference point ahead of the middle pillar, metres:
   * 262 mm. This is the 2018 Accord's driver H-point to B-post striker along
   * the car (M20185302, data sheet 3, p. 13), with the striker taken at the
   * front door's trailing edge, where the door latches to it. SAE J1516 and the
   * sedan package's L6 and H17 place the steering wheel from it.
   */
  export const PILLAR_SGRP: number = CAR_RECIPE_PILLAR_SGRP;

  /**
   * The rear doors' trailing edge behind the front doors' leading edge, metres:
   * 2059 mm, the 2018 Accord's front door leading edge (849 mm) and rear door
   * trailing edge (1210 mm) on either side of the side impact's centreline
   * (M20185302, data sheet 10).
   */
  export const REAR_DOOR: number = CAR_RECIPE_REAR_DOOR;

  /**
   * The rear seat's H-point ahead of the rear doors' trailing edge, metres: 203
   * mm, the 2018 Accord's rear passenger H-point to C-post striker along the
   * car (M20185302, data sheet 3), the striker taken at the rear door's
   * trailing edge, where the door latches to it.
   */
  export const REAR_SGRP: number = CAR_RECIPE_REAR_SGRP;

  /**
   * The seating reference point above the cushion's surface, metres, a
   * provisional value: 97.5 mm, recalled as the height of the H-point machine's
   * (HPM-II's) H-point above its seat pan and not read at a source. The public
   * sample of ISO 20176:2020 ends before its Annex A (the machine's
   * description) and Annex B (its specification and tolerances), which are the
   * source to read, as is SAE J4002. The rear seat's cushion lies at the front
   * seats' height, also a provisional value: the source to read is SAE J1100's
   * H5 or H30 of a named sedan's second row.
   */
  export const HIP: number = CAR_RECIPE_HIP;

  /**
   * The outside door handles' place, metres, a provisional value read by the
   * act that opens a door: each handle's middle `drop` below the belt line and
   * `aft` ahead of the door's rear edge, `length` long. The source to read is a
   * side NCAP report that locates the handle against the striker, or a maker's
   * body dimensions.
   */
  export const HANDLE: Readonly<IHandle> = CAR_RECIPE_HANDLE;
  /**
   * The driver's occupant centreline outboard of the car's centreline, metres:
   * 381 mm (SAE J826, 1995, 5.3.4), mirrored for the front passenger.
   */
  export const OCCUPANT: number = CAR_RECIPE_OCCUPANT;

  /**
   * The right foot's offset to the right of the occupant's centreline, metres:
   * half the 254 mm between a seated occupant's feet, centre to centre (ISO
   * 6549:1999, 5.7.2.1 and 5.7.1.1.1); the accelerator lies under it.
   */
  export const FOOT: number = CAR_RECIPE_FOOT;

  /**
   * The ball of foot's distance from the accelerator heel point along the pedal
   * plane, metres: 203 mm (SAE J1516, reaffirmed 1990, 3.3.4; ISO 20176:2020 p.
   * vii, consistent with ISO 6549 and SAE J1100, where it replaced an earlier
   * 200 mm).
   */
  export const BALL: number = CAR_RECIPE_BALL;

  /**
   * The steering wheel's centre aft of the ball of foot, metres: SAE J1100's L6
   * of a typical mid-size sedan, 550 mm (Park, Jones, Ebert, Reed and Hallman
   * 2018, Traffic Injury Prevention 19:825, p. 827).
   */
  export const WHEEL_AFT: number = CAR_RECIPE_WHEEL_AFT;

  /**
   * The steering wheel's centre above the accelerator heel point, metres: SAE
   * J1100's H17 of the same sedan, 646 mm (Park et al. 2018, p. 827).
   */
  export const WHEEL_HEIGHT: number = CAR_RECIPE_WHEEL_HEIGHT;

  /**
   * The pedal plane's angle from the floor at a seat height: SAE J1516's
   * equation 2.
   *
   * @param seatHeight The seating reference point above the accelerator heel
   *   point, SAE J1100's H30, metres.
   * @returns The angle, degrees, rising forward from the heel.
   */
  export function pedalPlane(seatHeight: number): number {
    return pedalPlaneCarRecipe(seatHeight);
  }

  /**
   * How far the seating reference point lies aft of the ball of foot at a seat
   * height: SAE J1516's class A tool reference line.
   *
   * @param seatHeight SAE J1100's H30, metres.
   * @returns The distance aft, metres.
   */
  export function seatAft(seatHeight: number): number {
    return seatAftCarRecipe(seatHeight);
  }
  /**
   * A pickup's tailgate opening, degrees: it drops to level, held by its stays,
   * a quarter turn from shut by the geometry of a gate hinged at its foot.
   */
  export const TAILGATE: number = CAR_RECIPE_TAILGATE;

  /**
   * The spacing of the road wheels' steering table, degrees of the mean road
   * wheel angle per row: linear interpolation between rows this close stays
   * within a hundredth of a degree of the Ackermann angle, the curve's second
   * derivative being under a radian per radian squared over a car's lock.
   */
  export const STEER_STEP: number = CAR_RECIPE_STEER_STEP;

  /**
   * The angle a front road wheel steers to so that its axle line meets the rear
   * axle's at the turn's centre: Ackermann steering geometry.
   *
   * @param centre The equivalent single wheel's angle at the middle of the
   *   front axle, degrees, positive to the left: the steering wheel's turn over
   *   the steering ratio, the angle that turns the car's path.
   * @param wheelbase The wheelbase, metres.
   * @param side The wheel's offset from the car's centre line, metres, positive
   *   to the left (`+X`): half the track.
   * @returns The wheel's steering angle, degrees, positive to the left; the
   *   inner wheel of a turn steers more than the outer.
   */
  export function ackermann(
    centre: number,
    wheelbase: number,
    side: number,
  ): number {
    return ackermannCarRecipe(centre, wheelbase, side);
  }

  /**
   * The car's running gear as a vehicle law reads it
   * (`AutoMovieMotionVehicle.drive` over the car's entity): Ackermann steering
   * through the steering wheel `wheel` at the car's steering ratio, its lock
   * half the lock-to-lock turn, the root centred between the axles, and the
   * four road wheels rolling on their spins, the front pair steered by their
   * coupling to `wheel` (`ackermann`).
   *
   * @param car The car.
   * @returns The car's vehicle sheet.
   */
  export function vehicle(
    car: AutoMovieArchetype<Affordance, Dimension>,
  ): IAutoMovieVehicleAckermann<Affordance> {
    return vehicleCarArchetype(car);
  }

  /**
   * The affordance ids; a class lacks the ids of the parts it does not have:
   *
   * - `driverDoor`, `passengerDoor`, and on a sedan, a hatchback and a pickup
   *   `rearLeftDoor`, `rearRightDoor`: the side doors' hinges at their front
   *   edges; a positive travel swings a door outward.
   * - `driverDoorHandle`, `passengerDoorHandle`, `rearLeftDoorHandle`,
   *   `rearRightDoorHandle`: the outside handles, each riding its door.
   * - `driverAperture`, `passengerAperture`, `rearLeftAperture`,
   *   `rearRightAperture`: the door openings, passed through into the car.
   * - `rearLeftSill`, `rearRightSill`: the bounded floor strip at each rear
   *   opening.
   * - `driverWindow`, `passengerWindow`, `rearLeftWindow`, `rearRightWindow`:
   *   each door's glass, sliding down into it, riding the door; and
   *   `driverWindowOpening` and the rest, the opening above the glass, its
   *   threshold riding the glass's top edge, clear to `height` with the glass
   *   fully down.
   * - `driverSeat`, `passengerSeat`, and except in a van `rearSeat`: the seats,
   *   facing forward; `driverSeatBack` and the rest, each back's reclining
   *   hinge, a positive travel tipping it back; absent where `recline` is 0, a
   *   back that does not recline.
   * - `wheel`: the steering wheel, its axis toward the driver; its travel is half
   *   the lock-to-lock turn to either side, positive to the left.
   * - `frontLeftWheel`, `frontRightWheel`: the front road wheels' steering, each
   *   about the upright through its centre, positive to the left, following
   *   `wheel` by its Ackermann angle (`ackermann`), so the inner wheel of a
   *   turn steers more than the outer; each rides its wheel's suspension.
   * - `frontLeftSuspension`, `frontRightSuspension`, `rearLeftSuspension`,
   *   `rearRightSuspension`: each road wheel's vertical suspension on the
   *   chassis, a slider running up along its frame's `+X`, a positive travel
   *   lifting the wheel toward the chassis by up to `bumpTravel` and a negative
   *   one dropping it by up to `droopTravel`.
   * - `frontLeftSpin`, `frontRightSpin`, `rearLeftSpin`, `rearRightSpin`: each
   *   road wheel's roll about its axle, a positive travel rolling it forward,
   *   the front pair riding their steering, the rear pair their suspension.
   * - `rightSteeringGrip`: the steering wheel's right rim, carried by the wheel's
   *   turn.
   * - `driverLeftRest`, `passengerLeftRest`, `passengerRightRest`: the places on
   *   the front cabin floor where the seated occupants' soles rest.
   * - `accelerator`: the accelerator pedal under the driver's right foot.
   * - `bonnet`: the bonnet's hinge at its rear edge; a positive travel lifts its
   *   front.
   * - `bonnetGrip`: a hook grip on the middle of the bonnet's leading edge,
   *   `+Y` ahead toward the opener and `+X` along the edge, riding `bonnet`.
   * - `boot`, `load`: a sedan's boot lid or a hatchback's tailgate, a positive
   *   travel lifting it, and the boot's floor.
   * - `bootGrip`: a hook grip on the middle of the lid's free edge, `+Y` back
   *   toward the opener and `+X` along the edge, riding `boot`: a sedan lid's
   *   rear edge, a hatchback tailgate's bottom edge on its outer face.
   * - `slidingDoor`, `slidingAperture`, `cargo`: a van's sliding side door on the
   *   kerb side, running back along `+X` of its frame, the opening it clears,
   *   and the cargo floor.
   * - `cargoLeftDoor`, `cargoRightDoor`: a van's two rear doors, meeting at the
   *   middle, each hinged at its outer edge on the body's rear face; a positive
   *   travel swings a door out behind the van, to 180 degrees, flat beside the
   *   body.
   * - `cargoLeftDoorHandle`, `cargoRightDoorHandle`: their outside handles near
   *   the middle, each riding its door.
   * - `tailgate`, `bed`: a pickup's tailgate, a positive travel lowering it, and
   *   the bed's floor.
   * - `tailgateGrip`: a hook grip on the middle of the pickup tailgate's top
   *   edge on its outer face, `+Y` back toward the opener and `+X` along the
   *   edge, riding `tailgate`.
   *
   * Each grip's `aperture` is its leaf's thickness and its `length` a door
   * handle's.
   */
  export type Affordance = CarAffordance;

  /**
   * The free dimensions, metres unless stated; a class lacks those of the parts
   * it does not have:
   *
   * - `length`, `width`, `height`, `wheelbase`: the car's overall sizes.
   * - `wheelDiameter`: a road wheel with its tyre.
   * - `seatHeight`: the seating reference point above the heel's rest, SAE
   *   J1100's H30.
   * - `steeringDiameter`: the steering wheel's rim.
   * - `steeringAngle`: the steering wheel's plane from upright, degrees.
   * - `steeringRatio`: steering wheel turn over road wheel turn, a ratio.
   * - `lockTurns`: steering wheel turns from lock to lock, a count.
   * - `doorSwing`: a side door's widest opening, degrees.
   * - `pedalTravel`: how far a pedal is pressed.
   * - `bonnetSwing`: the bonnet's widest opening, degrees.
   * - `recline`: how far a seat back reclines from its upright setting, degrees.
   * - `bumpTravel`, `droopTravel`: each road wheel's suspension travel from
   *   rest, up toward the chassis and down away from it.
   * - `bootSwing`: a boot lid's or tailgate's widest opening, degrees; a sedan
   *   and a hatchback.
   * - `sideDoorWidth`, `sideDoorHeight`: a van's sliding door opening;
   *   `sideStep`: the step at it, the van's cabin floor; `cargoFloor`: the
   *   cargo floor's height; `loadLength`: the cargo floor's length to the
   *   bulkhead.
   * - `bedLength`, `bedWidth`, `bedDepth`, `bedFloor`: a pickup bed's floor
   *   length, inside width and depth, and its floor's height; its rail, at the
   *   floor's height plus its depth, is the pickup's belt line.
   * - `frontOverhang`: the front of the car to the front wheels' centre, where a
   *   model's source gives it; otherwise the layout takes the measured sedan's
   *   share (`OVERHANG`).
   * - `mass`: kerb mass, kilograms.
   */
  export type Dimension = CarDimension;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CAR_RECIPE_UNITS;

  /**
   * The parameters: the class, the driving side, and any free dimension the
   * class has fixed to a value inside its band.
   */
  export type IParams =
    | ISedanParams
    | IHatchbackParams
    | IVanParams
    | IPickupParams;

  /** A sedan with one of its read models, on its single tyre. */
  export interface ISedanParams extends ISharedParams {
    /** Selects the sedan class. */
    kind: "sedan";

    /** The Corolla or Camry; drawn from the seed when absent. */
    model?: "corolla" | "camry";

    /** Never present: a sedan model has a single tyre. */
    tyre?: never;
  }

  /** A hatchback with one of its Jazz or Civic grades, on its single tyre. */
  export interface IHatchbackParams extends ISharedParams {
    /** Selects the hatchback class. */
    kind: "hatchback";

    /** A Jazz or Civic grade; drawn from the seed when absent. */
    model?: Extract<Model, `jazz${string}` | `civic${string}`>;

    /** Never present: a hatchback grade has a single tyre. */
    tyre?: never;
  }

  /** A van with one of its Transit models and tyres. */
  export interface IVanParams extends ISharedParams {
    /** Selects the van class. */
    kind: "van";

    /** The Transit Custom L1 or L2; drawn from the seed when absent. */
    model?: "transitL1" | "transitL2";

    /** Which of the model's two tyres; drawn from the seed when absent. */
    tyre?: "r16c" | "r17c";
  }

  /** A pickup with one of its Ranger models and tyres. */
  export interface IPickupParams extends ISharedParams {
    /** Selects the pickup class. */
    kind: "pickup";

    /** The Ranger 4x2 or 4x4; drawn from the seed when absent. */
    model?: "ranger4x2" | "ranger4x4";

    /** Which of the model's two tyres; drawn from the seed when absent. */
    tyre?: "r17" | "r18";
  }

  /**
   * The read models, each picked whole for its class:
   *
   * - `jazzElegance`, `jazzAdvance`, `jazzCrosstarAdvance`, `jazzAdvanceSport`,
   *   `civicElegance`, `civicSport`, `civicAdvance`: a hatchback's Honda Jazz
   *   and Civic grades.
   * - `corolla`, `camry`: a sedan's Toyota Corolla and Camry.
   * - `transitL1`, `transitL2`: a van's Ford Transit Custom L1 and L2.
   * - `ranger4x2`, `ranger4x4`: a pickup's Ford Ranger 4x2 and 4x4.
   */
  export type Model =
    | "jazzElegance"
    | "jazzAdvance"
    | "jazzCrosstarAdvance"
    | "jazzAdvanceSport"
    | "civicElegance"
    | "civicSport"
    | "civicAdvance"
    | "corolla"
    | "camry"
    | "transitL1"
    | "transitL2"
    | "ranger4x2"
    | "ranger4x4";

  /**
   * The tyres a model is offered on: the Transit's R16C and R17C, the Ranger's
   * R17 and R18.
   */
  export type Tyre = "r16c" | "r17c" | "r17" | "r18";

  /**
   * The band of each free dimension, by class; a read model's own figures and
   * ranges take precedence over them.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = CAR_BANDS;
  /** An outside door handle's place and length, the shape of `HANDLE`. */
  export interface IHandle {
    /** The handle's middle below the belt line, metres. */
    drop: number;

    /** The handle's middle ahead of the door's rear edge, metres. */
    aft: number;

    /** The handle's length, metres. */
    length: number;
  }

  /**
   * The parameters every car class shares: its class, model, tyre, driving side
   * and id, and an override for any of its dimensions, in that dimension's
   * unit. An override out of its band is refused, and each dimension left out
   * comes from the chosen model or is drawn from the seed.
   */
  interface ISharedParams extends Partial<Record<Dimension, number>> {
    /** Which class. */
    kind: Kind;

    /** Which read model of the class; drawn from the seed when absent. */
    model?: Model;

    /**
     * Which of the model's tyres, for a model offered on more than one; drawn
     * from the seed when absent.
     */
    tyre?: Tyre;

    /** Which side the driver sits on; left (`+X`) when absent. */
    drive?: "left" | "right";

    /** The model's id, unique in a scene; `car` when absent. */
    id?: string;
  }
}
