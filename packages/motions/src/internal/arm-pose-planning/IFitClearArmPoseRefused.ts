import type { HumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

/**
 * No clear pose: the planner refuses the goals.
 */
export interface IFitClearArmPoseRefused {
  /**
   * The goals have no clear pose.
   */
  success: false;

  /**
   * The planner's refusal.
   */
  refusal: HumanMotionAbort;
}
