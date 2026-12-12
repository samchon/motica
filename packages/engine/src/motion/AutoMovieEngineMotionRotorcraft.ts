import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { rotorcraftAutorotate } from "../internal/motion-rotorcraft/rotorcraftAutorotate";
import { rotorcraftPrepare } from "../internal/motion-rotorcraft/rotorcraftPrepare";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/** Rotorcraft body frames and blade angles by local seconds. */
export namespace AutoMovieEngineMotionRotorcraft {
  /** A point the craft passes. */
  export interface IWaypoint {
    /** Seconds since the plan starts, starting at zero and strictly increasing. */
    time: number;

    /** The craft's reference point, world metres. */
    position: IAutoMovieVector3;

    /** Degrees about +Y from +Z toward +X. A hover defaults to +Z. */
    heading?: number;

    /** Its velocity there, metres per second; free when absent. */
    velocity?: IAutoMovieVector3;
  }

  /** One rotor, its thrust along the craft's +Y. */
  export interface IRotor {
    /** Metres from the centre of mass in the craft's frame. */
    position: IAutoMovieVector3;

    /** The way it turns viewed from body +Y. */
    spin: "clockwise" | "counterclockwise";

    /**
     * Thrust over speed squared, newton second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    thrust: number;

    /**
     * Positive drag moment magnitude over speed squared, N·m·s².
     *
     * @exclusiveMinimum 0
     */
    moment: number;

    /**
     * The greatest speed, radians per second, positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;
  }

  /** A craft and the path it flies. */
  export interface IProps {
    /**
     * At least two waypoints on one hover or cubic flight arc. A moving arc
     * needs both endpoint velocities. Interior waypoints mark states on it.
     */
    waypoints: readonly IWaypoint[];

    /**
     * The mass, kilograms, positive.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /** Principal moments of inertia, kilogram square metres, positive. */
    inertia: IAutoMovieVector3;

    /** Four matched rotors in blade-output order. */
    rotors: readonly IRotor[];

    /**
     * The greatest tilt, degrees, above 0 and under 90.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 90
     */
    tilt: number;
  }

  /** A planned flight whose readers and instants use local seconds. */
  export interface IPlan extends IAutoMovieEngineMotionPlan {
    /** Unsigned radians per second in rotor order. Zero outside the plan. */
    rotors: (t: number) => number[];

    /** Signed degrees about body +Y since `start`, held outside the plan. */
    turns: (t: number) => number[];

    /** The greatest tilt reached, degrees. */
    tilt: number;
  }

  /** A single-rotor descent authored for a shot. */
  export interface IAutorotation {
    /** The displayed entry position, world metres. */
    position: IAutoMovieVector3;

    /** The displayed entry velocity, world metres per second. */
    velocity: IAutoMovieVector3;

    /** The entry second on the enclosing flight's clock. */
    time: number;

    /** The ground's height, world metres. */
    ground: number;

    /**
     * The rotor's displayed entry speed, radians per second, nonnegative.
     *
     * @minimum 0
     */
    speed: number;

    /** The rotor's direction viewed from body +Y. */
    spin: IRotor["spin"];

    /** Fixed heading in degrees about +Y, from +Z toward +X. */
    heading: number;

    /**
     * Entry pitch in degrees about body +X, within [-180, 180].
     *
     * @minimum -180
     * @maximum 180
     */
    pitch: number;

    /**
     * The flare marker's height above the ground, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    flare: number;

    /** The shot's maximum downward arrival speed, metres per second. */
    sink: number;

    /** Flare, cushion and touchdown keys in that order. */
    keys: readonly [
      flare: IAutorotationKey,
      cushion: IAutorotationKey,
      touchdown: IAutorotationKey,
    ];
  }

  /** A body and blade cue on the enclosing flight's clock. */
  export interface IAutorotationKey {
    /** The cue's second, strictly after the preceding one. */
    time: number;

    /** World metres. Flare lies on its marker, touchdown on the ground. */
    position: IAutoMovieVector3;

    /** World metres per second, with a continuous descent between keys. */
    velocity: IAutoMovieVector3;

    /**
     * Degrees about body +X within [-180, 180], with zero rate at the cue.
     *
     * @minimum -180
     * @maximum 180
     */
    pitch: number;

    /**
     * Displayed rotor speed, radians per second, nonnegative.
     *
     * @minimum 0
     */
    speed: number;
  }

  /** Why a flight is refused. */
  export type RefusalKind =
    | "waypoints"
    | "tilt"
    | "thrust"
    | "rotors"
    | "height"
    | "sink";

  /**
   * Prepares a fixed-heading hover or one cubic quadrotor flight arc.
   *
   * Body +Y follows acceleration minus gravity. Four matched rotors
   * sit on two noncollinear arms centred on the centre of mass in XZ.
   * Opposite rotors spin together. The two arms counter-rotate.
   *
   * The cubic matches endpoint positions and velocities. Keep rotor speeds
   * clear of their limits when the thrust direction changes, so the
   * continuous allocation check can certify them. Blade travel is integrated
   * in preparation.
   *
   * Follows Mellinger and Kumar (2011), "Minimum snap trajectory generation
   * and control for quadrotors", section III.
   *
   * Adapts Drake a09e1934c7efe9350ce61edb978375f6c9386862,
   * `examples/quadrotor/quadrotor_plant.cc`, `StabilizingLQRController` and
   * `QuadrotorPlant::DoCalcTimeDerivatives`, BSD-3.
   *
   * Emits `waypoint1`, `waypoint2`, and later waypoint instants.
   * Refuses infeasible or uncertified rotor allocation as `thrust`.
   */
  export function prepare(
    props: IProps,
  ): IAutoMovieResult<IPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(rotorcraftPrepare(props));
  }

  /**
   * Prepares a rotorcraft descent from authored body and blade keys.
   *
   * The entry, flare, cushion and touchdown cues follow the depicted sequence
   * in the FAA Helicopter Flying Handbook, FAA-H-8083-21B, chapter 11.
   * The plan and its readers use the enclosing flight's seconds.
   *
   * A cubic joins each pair of body positions and velocities. Pitch eases
   * between cues and blade travel integrates linearly keyed speed. Touchdown
   * reports the incoming velocity, followed by a held pose and angle.
   */
  export function autorotate(
    props: IAutorotation,
  ): IAutoMovieResult<IPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(rotorcraftAutorotate(props));
  }
}
