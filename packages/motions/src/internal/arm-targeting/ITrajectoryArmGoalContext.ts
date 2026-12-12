import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
} from "@automovie/interface";

/**
 * What a trajectory reads of its action's context: the body, and the pose the
 * action is entered with, whose arms are every trajectory's rest where its arm
 * states none. An action's context is one; a helper that lays a trajectory from
 * another pose (a seed, an address) states that pose as the entry.
 */
export interface ITrajectoryArmGoalContext {
  /**
   * The body.
   */
  body: IAutoMovieMotionHumanBody;

  /**
   * The entry: the displayed pose the action is entered with.
   */
  entry: Pick<IAutoMovieMotionHumanEntryState, "pose">;

  /** The authored action's recipient for trajectory findings. */
  notice?: IAutoMovieMotionHumanActionContext["notice"];
}
