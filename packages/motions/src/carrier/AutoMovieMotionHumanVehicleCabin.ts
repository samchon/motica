import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { vehicleCabinDrive } from "../internal/vehicle-cabin/vehicleCabinDrive";
import { vehicleCabinPilot } from "../internal/vehicle-cabin/vehicleCabinPilot";

/** Seated performances that combine a live primary control and one lever stroke. */
export namespace AutoMovieMotionHumanVehicleCabin {
  /** The seated entry and the action's fixed cues. */
  export interface ICabin {
    /** The moving seat and the rider's optional response to its movement. */
    seat: Pick<IAutoMovieMotionHumanBase.IRide, "site" | "share" | "attitude">;

    /** The left and right foot surfaces, read on the moving cabin. */
    feet: IAutoMovieMotionHumanBase.IFeet;

    /** The hand that stays with the primary control while the other works the lever. */
    primaryHand: AutoMovieHumanSide;

    /**
     * Positive seconds to take the primary control.
     *
     * @exclusiveMinimum 0
     */
    approach: number;

    /**
     * Positive seconds to scan the target and reach the lever.
     *
     * @exclusiveMinimum 0
     */
    scan: number;

    /**
     * Positive seconds from contact with the lever to completion of its stroke.
     *
     * @exclusiveMinimum 0
     */
    stroke: number;

    /**
     * Positive seconds for the operating hand to return to its entry position.
     *
     * @exclusiveMinimum 0
     */
    recover: number;
  }

  /** A grip that rides an independently articulated cabin lever. */
  export interface ILever {
    /** The grip site on the hinged lever. */
    target: IAutoMovieMotionFrameTargetSite;

    /** The signed change in lever angle, degrees in the hinge's coordinates. */
    angle: number;
  }

  /** A driver checking a mirror and shifting a hinged selector. */
  export interface IDrive extends ICabin {
    /** A rim grip carried by the authored steering wheel motion. */
    wheel: IAutoMovieMotionFrameTargetSite;

    /** The mirror the driver checks before shifting. */
    mirror: IAutoMovieMotionFrameTarget;

    /** The selector grip and its change of gear. */
    selector: ILever;
  }

  /** A pilot scanning an instrument and working a hinged throttle. */
  export interface IPilot extends ICabin {
    /** A grip carried by the authored yoke or stick motion. */
    yoke: IAutoMovieMotionFrameTargetSite;

    /** The instrument the pilot checks before moving the throttle. */
    instrument: IAutoMovieMotionFrameTarget;

    /** The throttle grip and its commanded travel. */
    throttle: ILever;
  }

  /**
   * Follow a moving steering rim with one hand while checking a mirror and shifting.
   *
   * Enter seated with both feet on their named surfaces and hands free. The
   * steering grip closes at `mirrorCheck` and remains through `shiftGear` and
   * `recover`. The other hand reaches during the mirror check, drives the
   * selector through the shift and returns to its entry position.
   *
   * The vehicle supplies its seat, pedals and steering motion, as Godot's
   * VehicleBody3D supplies steering independently of the rider (MIT,
   * 8bcb7986fa6b08727bac7d1db32920af445bf508, scene/3d/physics/vehicle_body_3d.cpp).
   * The selector's drive is published on the action clock.
   *
   * @throws {Error} For an incompatible entry, a
   *   nonpositive phase, an unreachable contact or unavailable lever travel.
   * @mechanics delegated
   */
  export function drive(
    context: IAutoMovieMotionHumanActionContext<IDrive>,
  ): ReturnType<typeof vehicleCabinDrive> {
    return vehicleCabinDrive(context);
  }

  /**
   * Follow a moving yoke or stick with one hand while scanning an instrument
   * and moving the throttle with the other.
   *
   * Enter seated with both feet on their named surfaces and hands free. The
   * primary grip closes at `instrumentScan`. The throttle moves from
   * `adjustThrottle` to `recover`; the primary grip stays through recovery.
   * Supply pedal sites on the aircraft's motion for both feet.
   *
   * @throws {Error} For an incompatible entry, a
   *   nonpositive phase, an unreachable contact or unavailable lever travel.
   * @mechanics delegated
   */
  export function pilot(
    context: IAutoMovieMotionHumanActionContext<IPilot>,
  ): ReturnType<typeof vehicleCabinPilot> {
    return vehicleCabinPilot(context);
  }
}
