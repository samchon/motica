import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
} from "@automovie/interface";

/** A finite cord carrying an already formed planar loop. */
export interface IAutoMovieEngineMotionChainCrack {
  /** Material arc length from the held root to the tip in metres. */
  length: number;

  /**
   * Positive half-height of the loop in metres.
   *
   * @exclusiveMinimum 0
   */
  loopScale: number;

  /** Bounds of the linearly varying cross-section radius. */
  taper: IAutoMovieEngineMotionChainCrack.ITaper;

  /** The release clock and the loop's initial propagation speed. */
  release: IAutoMovieEngineMotionChainCrack.IRelease;
}

/** Types for the finite loop's geometry and playback. */
export namespace IAutoMovieEngineMotionChainCrack {
  /** Radius at the two ends of the cord in metres. */
  export interface ITaper {
    /**
     * Positive radius at the held root.
     *
     * @exclusiveMinimum 0
     */
    rootRadius: number;

    /**
     * Positive radius at the tip, no larger than the root's.
     *
     * @exclusiveMinimum 0
     */
    tipRadius: number;
  }

  /** Initial motion of the loop with the crest at the root. */
  export interface IRelease {
    /** Film second when the loop begins to travel. */
    time: number;

    /**
     * Positive crest speed in metres per second at release.
     *
     * @exclusiveMinimum 0
     */
    speed: number;
  }

  /** A finite visual pulse in the root's local plane. */
  export interface IPrepared {
    /** Film second at release. */
    start: number;

    /** Film second when the crest reaches the tip. */
    end: number;

    /** Release and visual crack in time order. */
    instants: readonly IAutoMovieMotionTrajectory.IPlanInstant[];

    /** Prepare a section reader at a film second in constant time. */
    at: (time: number) => ISample;
  }

  /** A snapshot with independent material-point reads. */
  export interface ISample {
    /** Arc distance of the crest from the root in metres. */
    arc: number;

    /** Crest propagation speed in metres per second. */
    speed: number;

    /** Position at material arc distance, in metres in the cord frame. */
    position: (distance: number) => IAutoMovieVector3;

    /** Material velocity at arc distance, in metres per second. */
    velocity: (distance: number) => IAutoMovieVector3;
  }

  /** Why the visual pulse cannot be prepared. */
  export type RefusalKind = "length" | "loop" | "taper" | "release";
}
