import type { IAutoMovieMotionSuspension } from "@automovie/interface";

import { SUSPENSION_STEP } from "../internal/motion-suspension/SUSPENSION_STEP";
import { suspensionPrepare } from "../internal/motion-suspension/suspensionPrepare";

/**
 * Read a sprung body's offset in its chassis frame.
 */
export namespace AutoMovieEngineMotionSuspension {
  /** The longest default knot spacing, seconds. */
  export const STEP: number = SUSPENSION_STEP;

  /**
   * Prepare the response to chassis-local acceleration in metres per second squared.
   *
   * Pitch about chassis +X responds nose down to braking along −Z.
   * Roll about +Z responds to acceleration along +X. The static angle is
   * the corresponding gradient times acceleration in g (Milliken and
   * Milliken, Race Car Vehicle Dynamics, 1995, ch. 18).
   * Upward chassis acceleration `a_y` produces steady heave `−a_y / ω²`
   * metres along +Y, where `ω` is the heave angular frequency.
   *
   * The drive line through each interval's quarter and three-quarter samples
   * is solved by the exact triangle-hold response (Franklin, Powell and
   * Workman, Digital Control of Dynamic Systems, 1998, ch. 6).
   * A break splits the drive while displacement and velocity stay continuous.
   * Before `start` the body holds the first line's settled value at `start`.
   * After `end` it responds to the last line's value at `end` held constant.
   * A zero-width interval holds the settled value at that second.
   *
   * @param props Chassis acceleration, modes and interval on the same local
   *   clock, in seconds.
   * @returns A body sampled on that clock, or a refusal for an invalid
   *   interval, knot step or mode.
   */
  export function prepare(
    props: IAutoMovieMotionSuspension.IProps,
  ): IAutoMovieMotionSuspension.IResult {
    return suspensionPrepare(props);
  }
}
