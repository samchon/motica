import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFlight } from "../internal/flight-motion/prepareFlight";
import { flightAlong } from "../internal/motion-flight/flightAlong";
import type { IAutoMovieEngineMotionFlightClimb } from "./IAutoMovieEngineMotionFlightClimb";
import type { IAutoMovieEngineMotionFlightFlare } from "./IAutoMovieEngineMotionFlightFlare";
import type { IAutoMovieEngineMotionFlightLoop } from "./IAutoMovieEngineMotionFlightLoop";
import type { IAutoMovieEngineMotionFlightRoll } from "./IAutoMovieEngineMotionFlightRoll";
import type { IAutoMovieEngineMotionFlightTakeoff } from "./IAutoMovieEngineMotionFlightTakeoff";
import type { IAutoMovieEngineMotionFlightTurn } from "./IAutoMovieEngineMotionFlightTurn";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * A winged flight through the air, banked into its turns: climbs, descents,
 * loops, rolls, take-offs and landings.
 *
 * Use it for a plane, a glider, a bird or a dragon. For a helicopter or a drone
 * use `AutoMovieEngineMotionRotorcraft`, for the wings' beat
 * `AutoMovieEngineMotionWing`, and for a path on the ground
 * `AutoMovieEngineMotionTrajectoryPlanner`.
 *
 * Skill and seed change nothing here.
 */
export namespace AutoMovieEngineMotionFlight {
  /** One manoeuvre of a flight. */
  export type ILeg =
    | IAutoMovieEngineMotionFlightClimb
    | IAutoMovieEngineMotionFlightTurn
    | IAutoMovieEngineMotionFlightLoop
    | IAutoMovieEngineMotionFlightRoll
    | IAutoMovieEngineMotionFlightTakeoff
    | IAutoMovieEngineMotionFlightFlare;

  /** Where a flight starts. */
  export interface IStart {
    /** The aircraft's reference point, world metres. */
    position: IAutoMovieVector3;

    /** Degrees about +Y from +Z toward +X. */
    heading: number;

    /** The flight path's angle above level, degrees. */
    climb: number;

    /** The speed, metres per second, not negative. */
    speed: number;

    /** The film second it begins. */
    time: number;
  }

  /** A flight of legs. */
  export interface IProps {
    /** Where it starts. */
    start: IStart;

    /** The manoeuvres in order, at least one. */
    legs: readonly ILeg[];

    /** The greatest acceleration along the path, metres per second squared. */
    acceleration: number;

    /**
     * The greatest braking, metres per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    deceleration: number;

    /** The greatest bank, degrees; unlimited when absent. */
    bank?: number;

    /** The greatest roll speed, degrees per second; unlimited when absent. */
    roll?: number;

    /** The greatest load, in weights; unlimited when absent. */
    load?: number;

    /** The nose's angle above the path, degrees; 0 when absent. */
    incidence?: number;
  }

  /** The flight at one second. */
  export interface IState {
    /** The aircraft's frame and rates. */
    frame: IAutoMovieMotionFrameSample;

    /** Metres flown. */
    distance: number;

    /** Metres per second along the path. */
    speed: number;

    /** Degrees, positive toward the left wing. */
    bank: number;

    /** The path's angle above level, degrees. */
    climb: number;

    /** The lift over the weight. */
    load: number;
  }

  /** A planned flight. */
  export interface IPlan extends IAutoMovieEngineMotionPlan {
    /** The path's length, metres. */
    length: number;

    /** Each leg's film-second span, in the legs' order. */
    legs: readonly ILegSpan[];

    /** The flight's full state at a film second. */
    state: (t: number) => IState;
  }

  /** One leg's span. */
  export interface ILegSpan {
    /** The film second it begins. */
    start: number;

    /** The film second it ends. */
    end: number;
  }

  /** A flight whose path a planned ground trajectory already gives. */
  export interface IAlong {
    /** The planned trajectory, whose curvature the bank follows. */
    plan: IAutoMovieMotionTrajectory.IPlan;

    /** The greatest bank, degrees; unlimited when absent. */
    bank?: number;
  }

  /** Why a flight is refused. */
  export type RefusalKind =
    | "legs"
    | "speed"
    | "bank"
    | "roll"
    | "load"
    | "sink";

  /** Admitted flight or the attempted flight available for authoring review. */
  export type IResult = IAutoMovieResult<IPlan, IAutoMovieEngineKernelError<RefusalKind>>;

  /**
   * Plans a flight of manoeuvres from one start.
   *
   * Each turn banks with its lateral acceleration. A change in curvature at
   * a leg boundary can step bank and load. For a level turn with a gradual
   * roll-in, author a trajectory with a transition and pass it to `along`.
   * A turn that also changes climb checks bank and load at its ends. It claims the
   * body's frame, and instants `leg<k>Start`, `rotate`, `liftoff`, `flare` and
   * `touchdown`.
   *
   * Follows the FAA Airplane Flying Handbook, FAA-H-8083-3C, chapters 4, 6, 9
   * and 10. The touchdown sink limit is supplied by the caller.
   *
   * @param props The start, the legs and the limits.
   * @returns The flight, or a refusal: `legs` (axis `legs`) for none: give one;
   *   `speed` (axis `legs[i].speed`) out of reach: use one in `feasible`;
   *   `bank`, `roll` or `load` (axis `legs[i]`) past its limit: widen the turn,
   *   lengthen the roll or slow down; `sink` (axis `legs[i].sink`) past the
   *   flare's: raise its height.
   */
  export function prepare(
    props: IProps,
  ): IResult {
    return prepareFlight(props);
  }

  /**
   * Banks a flyer along a trajectory already planned.
   *
   * The bank is `atan(v² κ / g)` for the speed `v` and the curvature `κ`. Use
   * it for a level flight drawn as a trajectory. Authored easements vary
   * the bank with the sampled curvature. Admission checks the declared bends'
   * speeds and radii. An arbitrary sampler can exceed those values between
   * bends. For manoeuvres in height use
   * `prepare`.
   *
   * Follows the FAA Airplane Flying Handbook, FAA-H-8083-3C, chapter 3,
   * coordinated turns.
   *
   * @param props The trajectory and the greatest bank.
   * @returns The flight, or a refusal: `bank` (axis `plan`) past its limit:
   *   widen the turn or slow down.
   */
  export function along(
    props: IAlong,
  ): IResult {
    return flightAlong(props);
  }
}
