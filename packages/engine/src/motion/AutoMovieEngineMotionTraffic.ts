import type { IAutoMovieResult } from "@automovie/interface";


import { prepareMotionTraffic } from "../internal/traffic-motion/prepareMotionTraffic";
import type { AutoMovieEngineMotionPath } from "./AutoMovieEngineMotionPath";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * Vehicles on a street that follow the one ahead, change lanes and obey
 * signals.
 *
 * Use it for background traffic, and pose each vehicle with its own law at its
 * distance along the lane. For one vehicle on a drawn route use
 * `AutoMovieEngineMotionTrajectoryPlanner`. Skill changes nothing here.
 */
export namespace AutoMovieEngineMotionTraffic {
  /** One lane. */
  export interface ILane {
    /** The lane's id. */
    id: string;

    /** Its centreline, in the way of travel. */
    path: AutoMovieEngineMotionPath.IPrepared;

    /**
     * Its width, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    width: number;

    /**
     * Its speed limit, metres per second, positive.
     *
     * @exclusiveMinimum 0
     */
    limit: number;

    /** The lane to its left it may change to, run in the same direction. */
    left?: string;

    /** The lane to its right it may change to. */
    right?: string;

    /** The lanes it leads into; a vehicle leaves the scene when absent. */
    next?: readonly string[];
  }

  /** One vehicle's driver. */
  export interface IVehicle {
    /** The vehicle's id. */
    id: string;

    /** The lane it starts in. */
    lane: string;

    /** The distance of its front along the lane at the start, metres. */
    distance: number;

    /** Its speed at the start, metres per second, not negative. */
    speed: number;

    /** The film second it enters. */
    start: number;

    /**
     * Front to rear, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;

    /**
     * Its width, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    width: number;

    /** The lanes it takes at successive forks. Omitted choices take the first. */
    route?: readonly string[];

    /** The speed it wants, as a share of the limit; 1 when absent. */
    haste?: number;

    /** Its driving figures; `DRIVER` when absent. */
    driver?: IDriver;
  }

  /** Car-following and lane-change figures. */
  export interface IDriver {
    /**
     * The time gap kept, seconds, positive.
     *
     * @exclusiveMinimum 0
     */
    headway: number;

    /**
     * The least standing gap, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    gap: number;

    /**
     * The greatest acceleration, metres per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    acceleration: number;

    /**
     * The comfortable braking, metres per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    braking: number;

    /** How much the others' slowing weighs in a lane change, 0 to 1. */
    politeness: number;

    /** The gain that makes a change worth it, metres per second squared. */
    threshold: number;

    /** The hardest braking a change may force, metres per second squared. */
    safe: number;

    /**
     * Seconds a lane change takes, positive.
     *
     * @exclusiveMinimum 0
     */
    change: number;
  }

  /** The figures of Treiber 2000 and Kesting 2007 for a car. */
  export const DRIVER: Readonly<IDriver> = {
    headway: 1.5,
    gap: 2,
    acceleration: 1.4,
    braking: 2,
    politeness: 0.2,
    threshold: 0.1,
    safe: 4,
    change: 3,
  };

  /** A signal at a lane's stop line. */
  export interface ISignal {
    /** The lane. */
    lane: string;

    /** The stop line's distance along the lane, metres. */
    distance: number;

    /** The light at a film second. */
    light: (t: number) => "green" | "yellow" | "red";
  }

  /** A crossing lanes share, entered by one direction at a time. */
  export interface ICrossing {
    /** The lanes' spans that meet there. */
    spans: readonly ISpan[];

    /** Whether a lane yields to the ones listed before it. */
    priority: boolean;
  }

  /** A span of a lane. */
  export interface ISpan {
    /** The lane. */
    lane: string;

    /** Where it begins, metres along the lane. */
    from: number;

    /** Where it ends, metres. */
    to: number;
  }

  /** A street to run. */
  export interface IProps {
    /** The lanes, at least one. */
    lanes: readonly ILane[];

    /** The vehicles. */
    vehicles: readonly IVehicle[];

    /** The signals; none when absent. */
    signals?: readonly ISignal[];

    /** The crossings; none when absent. */
    crossings?: readonly ICrossing[];

    /** The first film second. */
    start: number;

    /** The last film second, after `start`. */
    end: number;

    /** Seconds between the planned keys; 0.1 when absent. */
    step?: number;

    /** The seed that varies each driver's figures; none vary when absent. */
    seed?: string;

    /** The spread of those figures, a share of each; 0.1 when absent. */
    spread?: number;
  }

  /** One vehicle's planned drive. */
  export interface IDrive extends IAutoMovieEngineMotionPlan {
    /** The vehicle's id. */
    id: string;

    /** Its origin lane during a change and its destination from completion. */
    lane: (t: number) => string;

    /** Its front's distance along that lane, metres. */
    distance: (t: number) => number;

    /** Its gap to the vehicle ahead, metres; `Infinity` with none. */
    gap: (t: number) => number;

    /** Its lane changes, stops and departures, by kind. */
    events: readonly IEvent[];
  }

  /** Something a driver does. */
  export interface IEvent {
    /** Film seconds. */
    time: number;

    /** What it does. */
    type: "changeLeft" | "changeRight" | "stop" | "go" | "brake" | "leave";
  }

  /** Why a street is refused. */
  export type RefusalKind = "lanes" | "vehicles" | "overlap" | "seconds";

  /**
   * Plans a street's traffic once over its window.
   *
   * Each integrator span advances fronts without overlapping a vehicle ahead
   * in any occupied lane. Authors align connected lane ends and declare all
   * shared crossing spans. A change reserves space in both neighboring lanes
   * until the minimum-jerk blend ends. Red lights stop at the line. Yellow
   * stops when the driver has room to brake comfortably.
   *
   * Each frame is placed at the vehicle's front. Reads binary-search retained
   * spans and sample their prepared lane paths. Signal callbacks and decisions
   * are evaluated at planning keys. A seed varies a driver's figures within
   * `spread`, from 0 inclusive to 1 exclusive.
   *
   * Uses the intelligent driver model for car following and MOBIL for lane
   * changes. Semi-implicit advances use the stepping described by Eclipse SUMO.
   *
   * @see {@link https://arxiv.org/abs/cond-mat/0002177 | Treiber, Hennecke and Helbing, 2000}
   * @see {@link https://arxiv.org/abs/0805.0300 | Kesting, Treiber and Helbing, 2007}
   * @see {@link https://sumo.dlr.de/docs/Simulation/Basic_Definition.html | SUMO time stepping}
   *
   * @param props The lanes, vehicles, signals and window.
   * @returns A drive per vehicle in input order, or a refusal with its input
   *   axis and a fix. `lanes` covers invalid geometry and lane references.
   *   `vehicles` covers invalid driver, vehicle or route data. `overlap` covers
   *   occupied entry positions. `seconds` covers invalid bounds, step or entry.
   */
  export function prepare(
    props: IProps,
  ): IAutoMovieResult<IDrive[], IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(prepareMotionTraffic(props, DRIVER));
  }
}
