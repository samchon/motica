import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * Contracts of motion warping for any entity (`AutoMovieEngineMotionWarp`): an
 * authored path brought onto a target by a displacement map over a window,
 * after Witkin and Popović 1995, Unreal's Motion Warping and Unity's
 * `MatchTarget`.
 */
export namespace IAutoMovieMotionWarp {
  /**
   * How the displacement reaches the path: added by the minimum-jerk share of
   * the window's time (`displace`), by the share of the window's authored path
   * length travelled (`skew`), or as a per-axis scale of the path about its
   * opening point (`scale`).
   */
  export type Mode = "displace" | "skew" | "scale";

  /** How much of each axis is warped (Unity's `MatchTargetWeightMask`). */
  export interface IMask {
    /**
     * Translation weights in [0, 1] along the target frame's x, y and z; all 1
     * when absent.
     */
    translation?: IAutoMovieVector3;

    /**
     * The rotation weight in [0, 1]; 1 when absent.
     *
     * @minimum 0
     * @maximum 1
     */
    rotation?: number;

    /**
     * `match` turns to the target's heading; `face` turns to face the target's
     * origin from the landing point. `match` when absent.
     */
    turn?: "match" | "face";

    /**
     * How much faster than the translation the turn completes, at least 1: a
     * rate of 2 finishes the turn halfway through the window. 1 when absent.
     *
     * @minimum 1
     */
    rotationRate?: number;
  }

  /** A warp's whole displacement, applied in full at its landing instant. */
  export interface IDisplacement {
    /** The translation, world metres, already masked. */
    translation: IAutoMovieVector3;

    /** The turn about world +Y, degrees, already masked. */
    yaw: number;
  }

  /** A scale warp's per-axis factors about the path's opening point. */
  export interface IScale {
    /** The factor along each world axis; 1 along an axis the path barely travels. */
    factors: IAutoMovieVector3;

    /**
     * The displacement left along the axes that could not be scaled, world
     * metres, to be added as a displacement warp.
     */
    rest: IAutoMovieVector3;
  }
}
