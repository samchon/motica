import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { EQUINE_HEAD_TRAJECTORY_DIPS } from "./EQUINE_HEAD_TRAJECTORY_DIPS";
import type { EquineHeadTrajectoryTurnReader } from "./EquineHeadTrajectoryTurnReader";
import type { IEquineHeadReachBars } from "./IEquineHeadReachBars";
import type { IEquineHeadReachTurn } from "./IEquineHeadReachTurn";
import type { IEquineHeadTrajectoryClearance } from "./IEquineHeadTrajectoryClearance";
import type { IEquineHeadTrajectoryObstacle } from "./IEquineHeadTrajectoryObstacle";
import type { IEquineHeadTrajectoryRadii } from "./IEquineHeadTrajectoryRadii";
import { pitchedEquineHeadReach } from "./pitchedEquineHeadReach";
import { prepareClearanceEquineHeadTrajectory } from "./prepareClearanceEquineHeadTrajectory";
import { prepareLegEquineHeadTrajectory } from "./prepareLegEquineHeadTrajectory";
import { prepareObstacleEquineHeadTrajectory } from "./prepareObstacleEquineHeadTrajectory";

/**
 * Plan a head trajectory against the currently displayed bars and obstacles:
 * the direct leg when it clears, else the first authored dip whose two legs
 * clear. Each candidate samples its two prepared quaternion curves for the
 * checks and, if admitted, the final pose read.
 * @param bars The current neck and head bars.
 * @param radii The neck and head capsule radii.
 * @param start The turns the trajectory leaves.
 * @param goal The turns the trajectory reaches.
 * @param obstacles Other bodies' obstacles in the model's own frame.
 * @param archetype The animal producing the trajectory.
 * @returns The turns at a share or the best path's clearance finding.
 */
export function planEquineHeadTrajectory(
  bars: IEquineHeadReachBars,
  radii: IEquineHeadTrajectoryRadii,
  start: IEquineHeadReachTurn,
  goal: IEquineHeadReachTurn,
  obstacles: readonly IEquineHeadTrajectoryObstacle[],
  archetype: string,
): AutoMovieArchetype.IAdmission<EquineHeadTrajectoryTurnReader> {
  const direct: EquineHeadTrajectoryTurnReader = prepareLegEquineHeadTrajectory(
    start,
    goal,
  );
  if (obstacles.length === 0) return { success: true, value: direct };
  const clearance: (
    turnAt: EquineHeadTrajectoryTurnReader,
  ) => IEquineHeadTrajectoryClearance = prepareClearanceEquineHeadTrajectory(
    bars,
    radii,
    obstacles.map(prepareObstacleEquineHeadTrajectory),
  );
  let best: IEquineHeadTrajectoryClearance = clearance(direct);
  if (best.gap >= 0) return { success: true, value: direct };
  for (const dip of EQUINE_HEAD_TRAJECTORY_DIPS) {
    const via: IEquineHeadReachTurn = pitchedEquineHeadReach(
      bars,
      dip,
      dip / 2,
    );
    const first: EquineHeadTrajectoryTurnReader =
      prepareLegEquineHeadTrajectory(start, via);
    const second: EquineHeadTrajectoryTurnReader =
      prepareLegEquineHeadTrajectory(via, goal);
    const path: EquineHeadTrajectoryTurnReader = (
      share: number,
    ): IEquineHeadReachTurn =>
      share <= 0.5 ? first(2 * share) : second(2 * share - 1);
    const clear: IEquineHeadTrajectoryClearance = clearance(path);
    if (clear.gap >= 0) return { success: true, value: path };
    if (clear.gap > best.gap) best = clear;
  }
  return refuseArchetypeOperation({
    kind: "articulation",
    archetype,
    axis: "target",
    value: best.gap,
    feasible: { kind: "range", minimum: 0, maximum: Infinity, unit: "m" },
    reason: `No head trajectory clears the other body: the best still passes ${-best.gap} m into its ${best.where}`,
    fix: "Place the target where the neck and head can reach it clear of the other body.",
  });
}
