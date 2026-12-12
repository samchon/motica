import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Opt-in planar clearance while preparing one person's journey. */
export interface IAutoMovieMotionHumanTravelAvoidance {
  /** Previously placed performers to pass; all such performers with `all`. */
  subjects?: readonly string[] | "all";

  /** Additional stationary circular footprints, world metres. */
  obstacles?: readonly IAutoMovieMotionHumanTravelAvoidance.IObstacle[];

  /** The performer's personal radius, metres; body breadth plus margin when absent. */
  clearance?: number;
}

/** Authored obstacles in the floor plane. */
export namespace IAutoMovieMotionHumanTravelAvoidance {
  /** A circular obstacle footprint. */
  export interface IObstacle {
    /** Its centre, world metres. The floor coordinate is ignored. */
    at: IAutoMovieVector3;

    /**
     * Physical radius, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;
  }
}
