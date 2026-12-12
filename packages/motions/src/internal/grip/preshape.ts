import type {
  AutoMovieHumanSide,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import type { IGrasp } from "./IGrasp";
import { clearPreshape } from "./clearPreshape";
import { digitTracks } from "./digitTracks";
import { weightKeys } from "./weightKeys";

/**
 * The hand's preshape on the way to a grasp, as one joint track per digit
 * bone: the digits open toward the open shape from the arm's leaving, fully
 * open at the peak share of the transport, and are given back to the closure
 * by the closing instant (Jeannerod 1984). Each track replaces the digits
 * beneath it under its own weight, so two hands gripping in one act (a
 * plough's two handles, a barbell) each keep their own.
 *
 * Without a part to clear, the open shape is held while the weight rises from
 * the arm's leaving to the peak and falls to the closing instant, each a
 * minimum-jerk stop. On a part with colliders the digits never enter it before
 * the closure, as a grasp planner opens the hand, approaches to contact and
 * only then closes it (GraspIt! `83a6d4c`, `src/DBase/graspit_db_planner.cpp`,
 * `testGraspDynamic`): the weight rises to the peak and holds, and the digits
 * take the cleared closure's keys (`clearPreshape`) from the peak to the
 * closing instant, where they meet the closed digits the hold keeps.
 */
export function preshape(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  grasp: IGrasp,
  prop: string | undefined,
  window: { start: number; end: number },
  peak: number,
  reach: IAutoMovieMotionHumanPreparedPart,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedJoint[], IAutoMovieMotionError, null> {
  const { start, end } = window;
  const top: number = start + peak * Math.max(0, end - start);
  const colliders:
    | readonly IAutoMovieCurlChainUntilContact.ICollider[]
    | undefined = grasp.colliders;
  if (
    colliders === undefined ||
    colliders.length === 0 ||
    grasp.fingers === undefined ||
    end <= top
  )
    return { success: true, value: digitTracks(
      [{ time: top, joints: grasp.open }],
      weightKeys([
        { time: start, value: 0 },
        { time: top, value: 1 },
        { time: end, value: 0 },
      ]),
      window,
    ) };
  const cleared: ReturnType<typeof clearPreshape> = clearPreshape(
      context,
      side,
      grasp.open,
      grasp.fingers,
      colliders,
      prop,
      { start: top, end },
      reach,
    );
  if (!cleared.success) return cleared;
  return { ...cleared, value: digitTracks(
    cleared.value,
    weightKeys([
      { time: start, value: 0 },
      { time: top, value: 1 },
    ]),
    window,
  ) };
}
