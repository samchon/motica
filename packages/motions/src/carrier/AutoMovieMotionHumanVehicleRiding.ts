import { noHumanMotionValue } from "../internal/human-refusal-diagnostics/noHumanMotionValue";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBikeTransfer,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanRide,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../authoring/AutoMovieMotionHumanBase";
import { HumanBikeTransfer } from "../internal/bicycle-transfers/HumanBikeTransfer";
import { prepareMobilityPlan } from "../internal/door-traversal/scene-mobility/prepareMobilityPlan";
import { vehicleRidingKitesurf } from "../internal/vehicle-riding/vehicleRidingKitesurf";
import { vehicleRidingRideElephant } from "../internal/vehicle-riding/vehicleRidingRideElephant";
import { vehicleRidingRideMechanicalBull } from "../internal/vehicle-riding/vehicleRidingRideMechanicalBull";
import { vehicleRidingRideMotorcycle } from "../internal/vehicle-riding/vehicleRidingRideMotorcycle";
import { vehicleRidingRideScooter } from "../internal/vehicle-riding/vehicleRidingRideScooter";
import { vehicleRidingRollerSkate } from "../internal/vehicle-riding/vehicleRidingRollerSkate";
import { vehicleRidingUnicycle } from "../internal/vehicle-riding/vehicleRidingUnicycle";
import { vehicleRidingWaterSki } from "../internal/vehicle-riding/vehicleRidingWaterSki";
import { vehicleRidingWindsurf } from "../internal/vehicle-riding/vehicleRidingWindsurf";

/** Riding and gliding actions on authored carrier and runner motion. */
export namespace AutoMovieMotionHumanVehicleRiding {
  /**
   * Mount or dismount an independently placed bicycle at a standing transfer.
   *
   * @param context The rider, bicycle and the permitted side of the race line.
   * @returns The prepared body, bicycle contacts and ground-contact cue.
   */
  export function bikeTransfer(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBikeTransfer>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    return prepareMobilityPlan(context, HumanBikeTransfer, HumanBikeTransfer.plan(context));
  }

  /** Timed travel on two worn skate runners. */
  export interface IRollerSkate extends Omit<
    IAutoMovieMotionHumanBase.IGlideTravel,
    "start" | "end" | "strokes"
  > {
    /**
     * Positive seconds for the left push and return.
     *
     * @exclusiveMinimum 0
     */
    leftPush: number;

    /**
     * Positive seconds for the right push and return.
     *
     * @exclusiveMinimum 0
     */
    rightPush: number;

    /**
     * Positive seconds to coast after the two pushes.
     *
     * @exclusiveMinimum 0
     */
    coast: number;

    /** Knee flexion in degrees, or the glide command's stance when absent. */
    crouch?: number;
  }

  /** The supported feet, live pull, and two hand contacts for a water glide. */
  export interface IWaterGlide {
    /**
     * Positive seconds of glide after the hands reach the control.
     *
     * @exclusiveMinimum 0
     */
    duration: number;

    /**
     * Positive seconds to reach the boom, bar or handle.
     *
     * @exclusiveMinimum 0
     */
    approach: number;

    /** The deck or ski sites that bear the two feet. */
    feet: IAutoMovieMotionHumanBase.IFeet;

    /** A distinct material grip site for each hand on the control. */
    grips: IAutoMovieMotionHumanBase.IFeet;

    /**
     * The sail, kite or boat load already borne by the equipment at entry.
     * The deck stance responds to it over the entire glide, including approach.
     */
    pull: IAutoMovieMotionHumanBase.IGlidePull;

    /** Knee flexion in degrees, or the glide command's stance when absent. */
    crouch?: number;
  }

  /** A seated entry on a moving carrier. */
  export interface ISeatRide extends Pick<
    IAutoMovieMotionHumanBase.IRide,
    "site" | "share" | "attitude"
  > {
    /**
     * Positive seconds carried after any grip approach.
     *
     * @exclusiveMinimum 0
     */
    duration: number;
  }

  /** A seated unicyclist carried by a saddle and two moving pedal sites. */
  export interface IUnicycle extends ISeatRide {
    /** The pedal sites, following the authored crank on its wheel. */
    pedals: IAutoMovieMotionHumanBase.IFeet;
  }

  /** A one-handed ride on a mechanical bull. */
  export interface IMechanicalBull extends ISeatRide {
    /**
     * Positive seconds to reach the handle.
     *
     * @exclusiveMinimum 0
     */
    approach: number;

    /** The bull's handle. */
    handle: IAutoMovieMotionFrameTargetSite;

    /** The hand on the handle. The other remains free. */
    hand: AutoMovieHumanSide;
  }

  /** A seated rider with feet on rests and both hands on the bars. */
  export interface IHandlebarRide extends Omit<
    ISeatRide,
    "share" | "attitude"
  > {
    /**
     * Positive seconds to reach the bar grips.
     *
     * @exclusiveMinimum 0
     */
    approach: number;

    /** The two peg sites fixed to the motorcycle seat's prop, or live scooter rests. */
    feet: IAutoMovieMotionHumanBase.IFeet;

    /** The separate live left and right bar grips. */
    grips: IAutoMovieMotionHumanBase.IFeet;
  }

  /**
   * Push left, push right, then coast or brake on two worn roller skates.
   *
   * Enter standing on both runners. Supply their worn sites, a route in
   * world metres and a speed cap. The base follows the route and banks
   * into bends using the shared glide command.
   *
   * @throws {Error} For an unsupported entry, invalid
   *   route or speed cap, missing runner sites, or infeasible stance.
   * @mechanics delegated
   */
  export function rollerSkate(
    context: IAutoMovieMotionHumanActionContext<IRollerSkate>,
  ): ReturnType<typeof vehicleRidingRollerSkate> {
    return vehicleRidingRollerSkate(context);
  }

  /**
   * Carry a seated unicyclist on its saddle, with both balls of the feet on
   * the live pedals. The cycle and its balance come from the authored carrier.
   *
   * @returns The prepared rider or the entry, duration or pedal findings.
   * @mechanics delegated
   */
  export function unicycle(
    context: IAutoMovieMotionHumanActionContext<IUnicycle>,
  ): ReturnType<typeof vehicleRidingUnicycle> {
    return vehicleRidingUnicycle(context);
  }

  /**
   * Follow a sailboard's deck sites while taking the boom in both hands.
   * The deck stance responds to the sail's supplied pull.
   *
   * @throws {Error} For an unsupported stance, an
   *   occupied hand, nonpositive timing, invalid pull, or unreachable boom.
   * @mechanics delegated
   */
  export function windsurf(
    context: IAutoMovieMotionHumanActionContext<IWaterGlide>,
  ): ReturnType<typeof vehicleRidingWindsurf> {
    return vehicleRidingWindsurf(context);
  }

  /**
   * Follow a kiteboard's deck sites while taking the kite bar in both hands.
   * The deck stance responds to the kite's supplied pull.
   *
   * @throws {Error} For an unsupported stance, an
   *   occupied hand, nonpositive timing, invalid pull, or unreachable bar.
   * @mechanics delegated
   */
  export function kitesurf(
    context: IAutoMovieMotionHumanActionContext<IWaterGlide>,
  ): ReturnType<typeof vehicleRidingKitesurf> {
    return vehicleRidingKitesurf(context);
  }

  /**
   * Follow two ski sites while taking the tow handle in both hands. The
   * deck stance responds to the boat's supplied pull.
   *
   * @throws {Error} For an unsupported stance, an
   *   occupied hand, nonpositive timing, invalid pull, or unreachable handle.
   * @mechanics delegated
   */
  export function waterSki(
    context: IAutoMovieMotionHumanActionContext<IWaterGlide>,
  ): ReturnType<typeof vehicleRidingWaterSki> {
    return vehicleRidingWaterSki(context);
  }

  /**
   * Ride a moving elephant astride, with the seat and both thighs carried at
   * the declared site. Enter in the supported pose that will ride the animal.
   *
   * @returns The prepared rider or the entry, duration or saddle findings.
   * @mechanics delegated
   */
  export function rideElephant(
    context: IAutoMovieMotionHumanActionContext<ISeatRide>,
  ): ReturnType<typeof vehicleRidingRideElephant> {
    return vehicleRidingRideElephant(context);
  }

  /**
   * Ride a mechanical bull astride with a single hand on the live handle.
   * The entry pose rides the translated and tilted saddle. The optional
   * attitude share controls how much the rider counter-tilts.
   *
   * @throws {Error} For a nonseated entry, occupied
   *   gripping hand, nonpositive timing, or unreachable handle.
   * @mechanics delegated
   */
  export function rideMechanicalBull(
    context: IAutoMovieMotionHumanActionContext<IMechanicalBull>,
  ): ReturnType<typeof vehicleRidingRideMechanicalBull> {
    return vehicleRidingRideMechanicalBull(context);
  }

  /**
   * Carry the astride entry with soles already on the seat's rigid pegs.
   * Reach its moving bar grips. The carrier includes cornering lean, as in Jolt's
   * MotorcycleController (MIT, 7f019b736a52c6ab2585583d588308cd50615292).
   *
   * @throws {Error} For a nonseated entry, occupied
   *   hand, nonpositive timing, a peg outside the entered sole or its
   *   carrier, or an unreachable grip.
   * @mechanics delegated
   */
  export function rideMotorcycle(
    context: IAutoMovieMotionHumanActionContext<IHandlebarRide>,
  ): ReturnType<typeof vehicleRidingRideMotorcycle> {
    return vehicleRidingRideMotorcycle(context);
  }

  /**
   * Ride a seated scooter with both soles on its floorboard and the hands on
   * its moving bar grips. The rider follows the scooter's authored lean.
   *
   * @throws {Error} For a nonseated entry, occupied
   *   hand, nonpositive timing, or unreachable floorboard site or grip.
   * @mechanics delegated
   */
  export function rideScooter(
    context: IAutoMovieMotionHumanActionContext<IHandlebarRide>,
  ): ReturnType<typeof vehicleRidingRideScooter> {
    return vehicleRidingRideScooter(context);
  }

  /**
   * Ride a car, a bicycle or a horse seated on it.
   *
   * Enter seated on the support, as `sit` on its seat leaves the body. The
   * seat carries the body for `duration` seconds; named feet stay on their
   * pedals or stirrups and named hands take their grips or reins by 0.6 s.
   * `rising` posts to a trot. The head, hands, arms and the trunk's turn are
   * yielded, so looking, waving, steering and aiming from the saddle play
   * over the ride, and any action may cut into it with an inertialized blend.
   *
   * @param context The seated occurrence and the support, feet and hands.
   * @returns The prepared ride, one `riding` span, or the support findings with
   *   any usable part of the ride already prepared.
   * @see AutoMovieMotionHumanBase.seatedRide
   * @mechanics delegated
   */
  export function rideSeated(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRide.IParams>,
  ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    const fitted: ReturnType<typeof AutoMovieMotionHumanBase.seatedRide> = AutoMovieMotionHumanBase.seatedRide(
      context,
      context.params,
    );
    if (fitted.value === null) return noHumanMotionValue(fitted);
    const { phases, base }: IAutoMovieMotionHumanBase.IPreparedSeatedRide = fitted.value;
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: { ...fitted, value: base },
      parts: [],
      interrupts: {
        any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
      },
      yields: [
        "head",
        "leftHand",
        "rightHand",
        "leftArm",
        "rightArm",
        "trunkTurn",
      ],
    });
  }
}
