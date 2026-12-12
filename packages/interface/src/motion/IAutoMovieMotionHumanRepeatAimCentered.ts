import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanRepeatAim } from "./IAutoMovieMotionHumanRepeatAim";

/** An axis pointing at a central target before and after each lateral sweep. */
export interface IAutoMovieMotionHumanRepeatAimCentered extends Pick<
  IAutoMovieMotionHumanRepeatAim,
  "type" | "effector" | "axis"
> {
  /** Moves from the target to one side, across to the other and back. */
  mode: "centered";
  /** The target at the centre of the sweep. */
  target: IAutoMovieMotionFrameTarget;
  /**
   * Full yaw about world up through the wrist, in (0, 180) degrees.
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 180
   */
  span: number;
  /**
   * Allow skill and seed to shorten the sweep and redistribute cycle times
   * within the window. Defaults to false, for equal full-span cycles.
   */
  vary?: boolean;
}
