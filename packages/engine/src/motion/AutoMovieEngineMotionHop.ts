import type {
  IAutoMovieResult,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionInterval,
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
} from "@automovie/interface";

import { hopPrepare } from "../internal/motion-hop/hopPrepare";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/** Repeated vertical spring-mass hops with ballistic flight. */
export namespace AutoMovieEngineMotionHop {
  /** A body hopping on one spring leg or on legs that move as one. */
  export interface IProps {
    /**
     * Finite positive mass in kilograms.
     *
     * @exclusiveMinimum 0
     */
    mass: number;

    /**
     * Finite positive spring stiffness in newtons per metre.
     *
     * @exclusiveMinimum 0
     */
    stiffness: number;

    /**
     * Finite positive rest length from the body point to support in metres.
     *
     * @exclusiveMinimum 0
     */
    leg: number;

    /**
     * Finite positive rise above takeoff in metres.
     *
     * @exclusiveMinimum 0
     */
    apex: number;

    /** Horizontal distance per hop in metres. Supply zero for fixed support. */
    distance: number;

    /**
     * Number of hops, a positive safe integer.
     *
     * @minimum 1
     * @type int64
     * @maximum 9007199254740991
     */
    count: number;

    /** Support point in world metres. A ground reader overrides its Y coordinate. */
    origin: IAutoMovieVector3;

    /** Course direction in world axes. Unused for fixed support. */
    direction: IAutoMovieVector3;

    /** Finite world Y in metres, read once at origin X and Z during preparation. */
    ground?: (x: number, z: number) => number;
  }

  /** One hop's stance and flight. */
  export interface IHop {
    /** Bearing interval from touchdown through the instant before takeoff. */
    stance: IAutoMovieMotionInterval;

    /** The flight's instant of maximum height. */
    apex: IAutoMovieMotionTrajectory.IPlanInstant;

    /** The fixed stance contact in world metres. */
    foot: IAutoMovieVector3;

    /** Greatest spring compression in metres. */
    compression: number;

    /** Greatest upward spring force in newtons. */
    force: number;
  }

  /** Body frame and spring length at the same plan second. */
  export interface ISample {
    /** Moving body in the world frame, with its velocity and acceleration. */
    frame: IAutoMovieMotionFrameSample;

    /** Spring length in metres. Flight holds the rest length. */
    leg: number;
  }

  /** A planned run of hops. */
  export interface IPlan extends IAutoMovieEngineMotionPlan {
    /** Hops in time order, starting at local second zero. */
    hops: readonly IHop[];

    /** Spring length in metres at plan second t. Flight holds the rest length. */
    leg: (t: number) => number;

    /** Read the body frame and spring length together with one phase lookup. */
    sample: (t: number) => ISample;
  }

  /** Why a run is refused. */
  export type RefusalKind =
    | "mass"
    | "stiffness"
    | "leg"
    | "apex"
    | "count"
    | "collapse"
    | "distance"
    | "origin"
    | "ground"
    | "range";

  /**
   * Prepare vertical spring-mass hops from an incoming touchdown at zero.
   *
   * A single spring carries the point mass on the world Y axis. Its rest length
   * sets touchdown and takeoff height above the support. Ground defaults to
   * origin.y. Supply stiffness high enough to keep the spring above zero
   * length at peak compression.
   *
   * Each stance includes touchdown and excludes takeoff. The plan publishes
   * one-based touchdown, takeoff and apex events, including a terminal
   * touchdown with incoming velocity. Reads beyond either bound or at NaN
   * hold the pose at rest. One prepared stance and projectile are reused
   * across hops. Preparation stores three events per hop and the final
   * touchdown. Each read searches the hop starts and evaluates one phase.
   *
   * Traveling hops require an inclined spring and a touchdown placement law.
   *
   * @see {@link https://doi.org/10.1016/0021-9290(89)90224-8 | Blickhan's spring-mass model}
   * @see {@link https://staff.fnwi.uva.nl/a.j.p.heck/Research/art/ICTMT10_1.pdf | Heck and Uylings' vertical solution}
   * @see {@link https://github.com/ethz-adrl/towr/blob/d6c6787aba07/towr/src/monoped_gait_generator.cc | TOWR's repeated support and flight}
   * @see {@link AutoMovieEngineAir.prepareProjectile} for the gravity-only flight.
   */
  export function prepare(
    props: IProps,
  ): IAutoMovieResult<IPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(hopPrepare(props));
  }
}
