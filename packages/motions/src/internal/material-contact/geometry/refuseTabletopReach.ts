import type { IAutoMovieMotionError, IAutoMovieMotionMeetingRole, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


export function refuseTabletopReach(
  name: "first" | "second",
  role: IAutoMovieMotionMeetingRole,
  reason: string,
  filmTime: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "reach",
    axis: `elbows.${name}`,
    value: role.subject,
    performer: role.subject,
    reason,
    fix: "set the seat, support point and clasp where that arm can reach them together",
  }, filmTime);
}
