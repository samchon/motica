import type {
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
} from "@automovie/interface";

import { motionMeetingMet } from "./motionMeetingMet";

/**
 * The meeting of a mutual action.
 *
 * @param kind The kind.
 * @returns The meeting at the roles present, in any order, each from the second
 * it sets out (`start`), the film second a role without its own start sets out
 * at, and the film seconds it holds over, its natural instants when absent.
 */
export function prepareMotionMeeting(
  kind: IAutoMovieMotionMeetingKind,
): (
  roles: readonly IAutoMovieMotionMeetingRole[],
  context: IAutoMovieMotionMeeting.IOfContext,
  window?: IAutoMovieMotionMeeting.IWindow,
) => IAutoMovieMotionMeeting.IResult {
  return (
    roles: readonly IAutoMovieMotionMeetingRole[],
    context: IAutoMovieMotionMeeting.IOfContext,
    window?: IAutoMovieMotionMeeting.IWindow,
  ): IAutoMovieMotionMeeting.IResult => motionMeetingMet(kind, roles, context, window);
}
