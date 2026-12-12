import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionJointTiming,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
} from "@automovie/interface";

import type { HumanMeetingIndex } from "../../human-performance-reading/human-performance-meeting/HumanMeetingIndex";
import { cast as humanPerformanceMeetingCast } from "../../human-performance-reading/human-performance-meeting/cast";
import { plays as humanPerformanceMeetingPlays } from "../../human-performance-reading/human-performance-meeting/plays";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { Partner } from "./Partner";

/**
 * A placed action's context, for preparing it again on the placed film: a
 * mutual act reads the meeting and the timing its roles agreed while they were
 * placed, the first recorded that lies ahead of its own start, and records
 * none.
 */
export function settleHumanContext(
  self: IHumanPerformanceState,
  meetings: HumanMeetingIndex,
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieMotionHumanActionContext {
  const { subject, offset: start, timing }: IAutoMovieMotionHumanActionContext =
    context;
  function cast(partner: Partner): readonly string[] {
    return humanPerformanceMeetingCast([
      subject,
      ...("subject" in partner ? [partner] : partner).map(
        (
          other: IAutoMovieMotionHumanActionContext.IPartner,
        ): string => other.subject,
      ),
    ]);
  }
  return {
    ...context,
    settled: true,
    meeting: (
      kind: IAutoMovieMotionMeetingKind,
      role: string,
      partner?: Partner,
      window?: IAutoMovieMotionMeeting.IWindow,
    ): IAutoMovieMotionMeeting.IResult => {
      const played: readonly string[] =
        partner === undefined ? [subject] : cast(partner);
      const kept: IAutoMovieMotionHumanPerformanceState.IMeetingRecord | undefined =
        meetings.last(kind.name, played, window);
      return kept !== undefined && kept.meeting.instants.relax > start
        ? { success: true, value: kept.meeting }
        : context.meeting(kind, role, partner, window);
    },
    ...(timing === undefined
      ? {}
      : {
          timing: (
            ...[act, role, partner, needs]: Parameters<typeof timing>
          ): ReturnType<typeof timing> => {
            const played: readonly string[] = cast(partner);
            const agreed: IAutoMovieMotionJointTiming | undefined = self.timings.find(
                (
                  record: IAutoMovieMotionHumanPerformanceState.IJointTimingRecord,
                ): boolean =>
                  record.act === act &&
                  humanPerformanceMeetingPlays(
                    record.roles.map(
                      ({
                        subject: of,
                      }: IAutoMovieMotionHumanPerformanceState.IJointRole): string =>
                        of,
                    ),
                    played,
                  ) &&
                  (record.agreed?.phases.at(-1)?.end ?? -Infinity) > start,
              )?.agreed;
            return agreed === undefined
              ? timing(act, role, partner, needs)
              : { success: true, value: agreed };
          },
        }),
  };
}
