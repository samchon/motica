import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseTrajectory } from "../../motion-path/timing/refuseTrajectory";
import { RAD2DEG } from "../../rotation/quaternion/RAD2DEG";
import { FOLLOW_PATH_MIN_SEGMENT } from "./FOLLOW_PATH_MIN_SEGMENT";
import type { IFollowPathSegment } from "./IFollowPathSegment";

/**
 * Validate the waypoints and cut them into arc-length-addressed stretches.
 */
export function buildFollowPathSegments(
  waypoints: readonly IAutoMovieVector3[],
): IAutoMovieResult<IFollowPathSegment[], IAutoMovieMotionTrajectory.IError, IFollowPathSegment[] | null> {
  if (waypoints.length < 2)
    return {
      ...refuseTrajectory("waypoints", waypoints.length, "path needs at least two waypoints", "Supply at least two distinct path waypoints."),
      value: null,
    };
  const segments: IFollowPathSegment[] = [];
  let from: number = 0;
  for (let i: number = 0; i + 1 < waypoints.length; ++i) {
    const dx: number = waypoints[i + 1]!.x - waypoints[i]!.x;
    const dz: number = waypoints[i + 1]!.z - waypoints[i]!.z;
    const stretch: number = Math.hypot(dx, dz);
    const end: number = from + stretch;
    if (stretch <= FOLLOW_PATH_MIN_SEGMENT || end <= from)
      return {
        ...refuseTrajectory(
          `waypoints[${i + 1}]`,
          waypoints[i + 1],
          stretch <= FOLLOW_PATH_MIN_SEGMENT
            ? `path waypoints ${i} and ${i + 1} coincide in XZ`
            : `path stretch ${i} must advance the arc length`,
          "Move the waypoint to advance by a representable distance in XZ.",
        ),
        value: segments.length === 0 ? null : segments,
      };
    segments.push({
      x: waypoints[i]!.x,
      z: waypoints[i]!.z,
      dirX: dx / stretch,
      dirZ: dz / stretch,
      yawDeg: Math.atan2(dx, dz) * RAD2DEG,
      length: stretch,
      from,
    });
    from = end;
  }
  return { success: true, value: segments };
}
