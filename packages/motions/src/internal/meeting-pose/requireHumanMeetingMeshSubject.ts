import type {
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingRole,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Require the performer placed in this mesh role. */
export function requireHumanMeetingMeshSubject(
  meeting: IAutoMovieMotionMeeting,
  role: string,
  i: number,
): IAutoMovieResult<string, IAutoMovieMotionError, null> {
  const present:
    | Pick<IAutoMovieMotionMeetingRole, "name" | "subject">
    | undefined = meeting.roles.find(
    (r: Pick<IAutoMovieMotionMeetingRole, "name" | "subject">): boolean =>
      r.name === role,
  );
  if (present === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: `roles[${i}]`,
      value: role,
      feasible: {
        kind: "alternatives",
        values: meeting.roles.map(
          (r: Pick<IAutoMovieMotionMeetingRole, "name" | "subject">): string =>
            r.name,
        ),
      },
      reason: `the meeting "${meeting.kind}" has no performer in the role "${role}"`,
      fix: "place a performer in every role the key pose adapts",
    });
  return { success: true, value: present.subject };
}
