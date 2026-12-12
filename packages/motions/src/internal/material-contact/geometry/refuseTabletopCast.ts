import type { IAutoMovieMotionError, IAutoMovieMotionMeetingRole, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


export function refuseTabletopCast(
  roles: readonly Pick<IAutoMovieMotionMeetingRole, "name" | "subject">[],
  filmTime?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "participant",
    axis: "roles",
    value: roles.map(({ subject }) => subject),
    reason: "a supported tabletop clasp needs both seated performers",
    fix: "name the first and second performers",
  }, filmTime);
}
