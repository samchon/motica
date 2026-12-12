import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionJointTiming,
} from "@automovie/interface";

import { cast as humanPerformanceMeetingCast } from "../../human-performance-reading/human-performance-meeting/cast";
import { place as humanPerformanceMeetingPlace } from "../../human-performance-reading/human-performance-meeting/place";
import { plays as humanPerformanceMeetingPlays } from "../../human-performance-reading/human-performance-meeting/plays";
import { prepareSetsOut as humanPerformanceMeetingPrepareSetsOut } from "../../human-performance-reading/human-performance-meeting/prepareSetsOut";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { IAgreeMotionJointTimingRole } from "../IAgreeMotionJointTimingRole";
import { agreeMotionJointTiming } from "../agreeMotionJointTiming";
import type { IJointTimingRecord } from "./IJointTimingRecord";
import type { IPartner } from "./IPartner";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * The action context's timing reader (`IAutoMovieMotionHumanActionContext.timing`):
 * one agreed phase timing per mutual act, kept under the act's meeting key in
 * the meeting cache (`HumanPerformanceMeeting.key`) and agreed by the one
 * agreement a meeting's instants use (`agreeMotionJointTiming`).
 *
 * A role states its needs, then its partners' earlier actions are placed, up
 * to this role's start (`HumanPerformanceMeeting.place`). A partner whose part
 * of the act starts earlier states its own needs in that part and agrees the
 * record from every role stated, and this role reads it back. Any other
 * partner, one whose part starts with this one or waits on it, is agreed from
 * its set-out second alone, and its needs are checked against the record when
 * it plans (`fits`), reading this role as finally placed. A role reads a
 * record another role agreed only while the record's last phase still lies
 * ahead of its own start, so a later repeat of the act agrees anew.
 */

/**
 * The timing reader of one placed action.
 * Parameter self: The performance's state.
 * Parameter subject: The action's performer.
 * Parameter start: The film second of the action's time zero, where this
 * role sets out.
 * Returns: The reader.
 */
export function reader(
  self: IHumanPerformanceState,
  subject: string,
  start: number,
): NonNullable<IAutoMovieMotionHumanActionContext["timing"]> {
  return (
    act: string,
    _role: string,
    partner: IPartner | readonly IPartner[],
    needs: readonly IAutoMovieMotionJointTiming.INeed[],
  ): ReturnType<typeof agreeMotionJointTiming> => {
    const others: readonly IPartner[] =
      "subject" in partner ? [partner] : partner;
    const cast: string[] = [
      subject,
      ...others.map((o: IPartner): string => o.subject),
    ];
    const played: readonly string[] = humanPerformanceMeetingCast(cast);
    function latest(): IJointTimingRecord | undefined {
      return [...self.timings].reverse().find(
        (record: IJointTimingRecord): boolean =>
          record.act === act &&
          humanPerformanceMeetingPlays(
            record.roles.map(
              ({
                subject: of,
              }: IAutoMovieMotionHumanPerformanceState.IJointRole): string =>
                of,
            ),
            played,
          ),
      );
    }
    const own: IAutoMovieMotionHumanPerformanceState.IJointNeeds = {
      start,
      needs: [...needs],
    };
    // A record another role agreed, while it still lies ahead.
    function agreed(): IAutoMovieMotionJointTiming | undefined {
      const timing: IJointTimingRecord | undefined = latest();
      return timing?.agreed !== undefined &&
        timing.by !== subject &&
        (timing.agreed.phases.at(-1)?.end ?? -Infinity) > start
        ? timing.agreed
        : undefined;
    }
    // This role's needs fit the record: each phase it names gives it at
    // least its need, from its own set-out second for a phase it starts in.
    function fits(
      record: IAutoMovieMotionJointTiming,
    ): ReturnType<typeof agreeMotionJointTiming> {
      for (const phase of record.phases) {
        const need: IAutoMovieMotionJointTiming.INeed | undefined =
          own.needs.find(
            (n: IAutoMovieMotionJointTiming.INeed): boolean =>
              n.name === phase.name,
          );
        if (need === undefined) continue;
        const given: number = phase.end - Math.max(phase.start, start);
        if (need.least > given + 1e-9)
          return refuseHumanMotion({
            performer: subject,
            act,
            kind: "participant",
            axis: "roles",
            value: subject,
            feasible: {
              kind: "range",
              minimum: 0,
              maximum: given,
              unit: "s",
            },
            reason: `${subject} needs ${need.least.toFixed(3)} s for the ${act}'s phase "${phase.name}", and the timing its partner agreed gives it ${given.toFixed(3)} s, to ${phase.end.toFixed(3)} s`,
            fix: "place this performer's earlier actions before the partner's part of the act, so its needs are agreed, or shorten what it does in that phase",
          }, Math.max(start, phase.start));
      }
      return { success: true, value: record };
    }
    const early: IAutoMovieMotionJointTiming | undefined = agreed();
    if (early !== undefined) return fits(early);

    // State this role's needs: beside the other roles' stated so far, or
    // alone where a record is already agreed (this role's own earlier
    // agreement, or a past repeat of the act).
    const kept: IJointTimingRecord | undefined = latest();
    const stated: IJointTimingRecord["roles"] = played.map(
      (
        of: string,
        i: number,
      ): IAutoMovieMotionHumanPerformanceState.IJointRole => ({
        subject: of,
        needs:
          of === subject
            ? own
            : kept === undefined || kept.agreed !== undefined
              ? undefined
              : kept.roles[i]!.needs,
      }),
    );
    self.timings.push({ act, roles: stated });
    humanPerformanceMeetingPlace(self, others, start);
    const planned: IAutoMovieMotionJointTiming | undefined = agreed();
    if (planned !== undefined) return fits(planned);

    // Agree from every role stated; a partner that stated nothing yet sets
    // out where its placed actions end.
    const all: IJointTimingRecord["roles"] = latest()?.roles ?? stated;
    const record: ReturnType<typeof agreeMotionJointTiming> = agreeMotionJointTiming(
      cast.map((of: string): IAgreeMotionJointTimingRole => {
        const needs:
          | IAutoMovieMotionHumanPerformanceState.IJointNeeds
          | undefined = all[played.indexOf(of)]!.needs;
        return needs === undefined
          ? {
              subject: of,
              start: humanPerformanceMeetingPrepareSetsOut(self, of)(start),
              needs: [],
            }
          : { subject: of, ...needs };
      }),
    );
    if (!record.success) return record;
    self.timings.push({ act, roles: all, agreed: record.value, by: subject });
    return record;
  };
}
