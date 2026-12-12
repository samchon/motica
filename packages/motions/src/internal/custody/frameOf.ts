import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionMeeting,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * This performer's contact frame of a shared meeting.
 */
export function frameOf(
  context: Pick<IAutoMovieMotionHumanActionContext, "subject">,
  meeting: Pick<IAutoMovieMotionHumanMeeting.IShared, "frames"> & {
    meeting: Pick<IAutoMovieMotionMeeting, "roles">;
  },
  filmTime?: number,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  const role: { name: string } | undefined = meeting.meeting.roles.find(
    (r: { subject: string }): boolean => r.subject === context.subject,
  );
  const frame: IAutoMovieRigidTransform | undefined =
    role === undefined ? undefined : meeting.frames[role.name];
  if (frame === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "meeting",
      value: context.subject,
      feasible: {
        kind: "alternatives",
        values: meeting.meeting.roles.map(
          (r: { subject: string }): string => r.subject,
        ),
      },
      reason: `${context.subject} plays no role of the meeting`,
      fix: "share the meeting with a role this performer plays",
    }, filmTime);
  return { success: true, value: frame };
}
