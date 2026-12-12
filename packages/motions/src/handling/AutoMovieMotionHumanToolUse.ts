import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanUseTool,
} from "@automovie/interface";

import { useTool as toolUseUseTool } from "../internal/tool-use/useTool";

/**
 * Working with a tool held in one hand.
 */
export namespace AutoMovieMotionHumanToolUse {
  /**
   * Cycles of a one-handed tool over a work point from the entered support:
   * hammering, sawing, stirring or turning a screwdriver
   * (`IAutoMovieMotionHumanUseTool.IParams`).
   *
   * The tool is the prop the hand already holds; its working face is the goal
   * on the work and the hand follows from it, turned the least that lays the
   * held tool on the work's line. The hand reaches the working pose in the
   * aimed movement time (McIntosh et al. 2018), works `count` cycles and
   * returns, its fingers closed as the grip left them. Path skill and seed
   * vary the free stroke. It uses the current planted, seated, kneeling or
   * carried body. An authored surface normal directs the driver into a screw,
   * including upward into a ceiling, and sets the working side of a keyed tool.
   *
   * Events: `recover` as the last cycle ends.
   *
   * @param context The occurrence, with the tool, work and cycles bound.
   * @returns The prepared tool work and its offer to a partner, or findings.
   *   Returns `affordance` on `prop` when no hand
   *   holds the tool, or on `on` for work the tool cannot do; `reach` when the
   *   work point lies beyond the arm. An unreachable overhead point reports
   *   its height in world metres on `on`.
   * @mechanics local the tool cycles' strokes and clock
   *   (`motionHumanToolCycles`, `useToolClock`)
   */
  export function useTool(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanUseTool.IParams>,
  ): ReturnType<typeof toolUseUseTool> {
    return toolUseUseTool(context);
  }
}
