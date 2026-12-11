import type {
  IAutoMovieError,
  IAutoMovieMotionWarp,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { warpAdmit } from "../internal/motion-warp/warpAdmit";
import { warpPrepareApply } from "../internal/motion-warp/warpPrepareApply";
import { warpPrepareDisplacement } from "../internal/motion-warp/warpPrepareDisplacement";
import { warpPrepareRotate } from "../internal/motion-warp/warpPrepareRotate";
import { warpPrepareShare } from "../internal/motion-warp/warpPrepareShare";
import { warpPrepareSkew } from "../internal/motion-warp/warpPrepareSkew";
import { warpPrepareTurn } from "../internal/motion-warp/warpPrepareTurn";
import { warpScale } from "../internal/motion-warp/warpScale";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * Retarget an authored path at its landing instant.
 *
 * Uses the displacement map of Witkin and Popović (SIGGRAPH 1995) and
 * target-frame weights as in Unity's `Animator.MatchTarget`.
 */
export namespace AutoMovieEngineMotionWarp {
  /**
   * Bind the mask and optional world pivot for a landing correction.
   *
   * Wrap the heading difference to (−180, 180] degrees before weighting it.
   * With a pivot, compute translation from the turned landing point. Full
   * translation weights align that point with the target origin.
   * A target directly above or below a face-mode landing gives zero turn.
   */
  export function prepareDisplacement(
    mask?: IAutoMovieMotionWarp.IMask,
    pivot?: IAutoMovieVector3,
  ): (
    landing: IAutoMovieRigidTransform,
    target: IAutoMovieRigidTransform,
  ) => IAutoMovieMotionWarp.IDisplacement {
    return warpPrepareDisplacement(mask, pivot);
  }

  /**
   * Admit a landing correction within its stretch and turn limits.
   *
   * Travel is the nonnegative authored path length over the window, in metres.
   * If both limits fail, report stretch first.
   */
  export function admit(
    warp: IAutoMovieMotionWarp.IDisplacement,
    travel: number,
    limits: IAdmitLimits,
  ): IAdmission {
    return warpAdmit(warp, travel, limits);
  }

  /** How far a warp may bend an authored path. */
  export interface IAdmitLimits {
    /**
     * The largest translation, as a share of the path's travel, from 0.
     *
     * @minimum 0
     */
    stretch: number;

    /**
     * The largest turn, degrees, from 0.
     *
     * @minimum 0
     */
    turn: number;
  }

  /** An admitted correction or neutral correction with its limit finding. */
  export type IAdmission = IAutoMovieResult<
    IAutoMovieMotionWarp.IDisplacement,
    ILimitError
  >;

  /** A warp beyond a limit. */
  export interface ILimitError extends IAutoMovieEngineKernelError<"stretch" | "turn"> {
    /** The amount the warp asks. */
    asked: number;

    /** The most the limit allows. */
    limit: number;
  }

  /**
   * Prepare the minimum-jerk translation weight over local seconds.
   *
   * End follows start. The weight is 0 through start and 1 from end onward.
   */
  export function prepareShare(
    start: number,
    end: number,
  ): (t: number) => number {
    return warpPrepareShare(start, end);
  }

  /**
   * Prepare the minimum-jerk turn weight over local seconds.
   *
   * End follows start. Rate is at least 1. A rate of 2 ends the turn halfway
   * through the translation window.
   */
  export function prepareTurn(
    start: number,
    end: number,
    rate: number,
  ): (t: number) => number {
    return warpPrepareTurn(start, end, rate);
  }

  /**
   * Prepare warp weight from cumulative chord length, as in Unreal's skew warp.
   *
   * Sample at preparation on uniform local-second intervals no longer than
   * `step`. Hold the weight while travel pauses. A still path uses the
   * minimum-jerk time weight.
   *
   * Cumulative chord lengths follow Godot 7c97c297793c,
   * `scene/resources/curve.cpp`, `Curve3D::_bake`.
   *
   * @returns The weight reader or findings from the clock or a declined
   *   path sample. A partial length cannot normalize the whole path.
   */
  export function prepareSkew<ErrorT extends IAutoMovieError = never>(
    path: (t: number) => IAutoMovieVector3 | IAutoMovieResult<IAutoMovieVector3, ErrorT, null>,
    start: number,
    end: number,
    step: number,
  ): IAutoMovieResult<(t: number) => number, ErrorT | ISkewError, null> {
    return warpPrepareSkew(path, start, end, step);
  }

  /** The skew clock does not advance or its sampling interval is not positive. */
  export type ISkewError = IAutoMovieEngineKernelError<"end" | "step">;

  /**
   * The per-axis scale that maps a path's travel from its opening point to its
   * landing point onto the travel to a goal, in world axes. An axis along
   * which the path travels less than a millimetre cannot be scaled; it keeps a
   * factor of 1 and is reported as left to a displacement (`rest`).
   *
   * @param opening The path's point as the window opens, world.
   * @param landing The path's point at its landing instant, world.
   * @param goal Where the path must land instead, world: the landing point
   *   moved by a displacement's translation.
   * @returns The factors and the residual displacement, world metres.
   */
  export function scale(
    opening: IAutoMovieVector3,
    landing: IAutoMovieVector3,
    goal: IAutoMovieVector3,
  ): IAutoMovieMotionWarp.IScale {
    return warpScale(opening, landing, goal);
  }

  /**
   * Bind a world translation to apply by weight to a live world point.
   */
  export function prepareApply(
    warp: IAutoMovieMotionWarp.IDisplacement,
  ): (point: IAutoMovieVector3, weight: number) => IAutoMovieVector3 {
    return warpPrepareApply(warp);
  }

  /**
   * Bind a yaw to apply by weight about world +Y to a live rotation.
   */
  export function prepareRotate(
    warp: IAutoMovieMotionWarp.IDisplacement,
  ): (rotation: IAutoMovieQuaternion, weight: number) => IAutoMovieQuaternion {
    return warpPrepareRotate(warp);
  }
}
