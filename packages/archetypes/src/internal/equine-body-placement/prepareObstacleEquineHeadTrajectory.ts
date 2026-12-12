import { AutoMovieEngineMath, AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { EQUINE_HEAD_TRAJECTORY_ORIGIN } from "./EQUINE_HEAD_TRAJECTORY_ORIGIN";
import type { IEquineHeadTrajectoryObstacle } from "./IEquineHeadTrajectoryObstacle";
import type { IEquineHeadTrajectoryPreparedObstacle } from "./IEquineHeadTrajectoryPreparedObstacle";

/**
 * Bind the current obstacle before checking the neck and head at each share:
 * a solid's segment distance reader, or a bar's segment-to-segment distance
 * less its radius.
 * @param obstacle The obstacle in the model's own frame.
 * @returns The obstacle's signed separation from a moving capsule.
 */
export function prepareObstacleEquineHeadTrajectory(
  obstacle: IEquineHeadTrajectoryObstacle,
): IEquineHeadTrajectoryPreparedObstacle {
  if (obstacle.kind === "solid") {
    // Godot's convex polygon shape builds its hull in _setup and reuses it
    // for segment queries. This reader belongs to the current obstacle pose.
    const distance: AutoMovieEnginePhysics.SegmentDistance =
      AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(obstacle.shape)(
        EQUINE_HEAD_TRAJECTORY_ORIGIN,
      );
    return {
      id: obstacle.id,
      gap: (
        from: IAutoMovieVector3,
        to: IAutoMovieVector3,
        radius: number,
      ): number => distance(from, to) - radius,
    };
  }
  return {
    id: obstacle.id,
    gap: (
      from: IAutoMovieVector3,
      to: IAutoMovieVector3,
      radius: number,
    ): number =>
      AutoMovieEngineMath.closestPointsBetweenSegments(
        from,
        to,
        obstacle.from,
        obstacle.to,
      ).distance -
      radius -
      obstacle.radius,
  };
}
