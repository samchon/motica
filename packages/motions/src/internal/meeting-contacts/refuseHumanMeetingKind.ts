import type { IAutoMovieMotionError, IAutoMovieMotionMeetingRole, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * Refuse a contact out of a role's reach.
 */
export function refuseHumanMeetingKind(
  kind: string,
  role: IAutoMovieMotionMeetingRole,
  gap: number,
  minimum: number,
  maximum: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "reach",
    performer: role.subject,
    axis: "roles",
    value: gap,
    feasible: { kind: "range", minimum, maximum, unit: "m" },
    reason: `the ${kind}'s contact lies out of the reach of ${role.subject} in the role "${role.name}" at a floor gap of ${gap.toFixed(3)} m`,
    fix: "stand the performers within the floor gap given",
  });
}
