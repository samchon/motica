import type {
  AutoMovieMotionHumanActionKey,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionMeeting,
  IAutoMovieMotionMeetingKind,
  IAutoMovieMotionMeetingRole,
} from "@automovie/interface";

import { findHumanPerson } from "../../action-placement";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { prepareReadHumanFrame } from "../../frame-composition/prepareReadHumanFrame";
import { prepareMotionMeeting } from "../../meeting-timing/prepareMotionMeeting";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { IHumanFrame } from "../IHumanFrame";
import { skill as humanPerformanceStyleSkill } from "../human-performance-style/skill";
import { readHumanPerformancePerson } from "../readHumanPerformancePerson";
import type { HumanMeetingIndex } from "./HumanMeetingIndex";
import type { IPartner as IPartnerType } from "./IPartner";
import type { IReaderContext } from "./IReaderContext";
import type { ReaderPartner } from "./ReaderPartner";
import { cast as humanPerformanceMeetingCast } from "./cast";
import { place as humanPerformanceMeetingPlace } from "./place";
import { prepareSeated as humanPerformanceMeetingPrepareSeated } from "./prepareSeated";
import { prepareSetsOut as humanPerformanceMeetingPrepareSetsOut } from "./prepareSetsOut";

/*
 * The action context's meeting reader (`IHumanActionContext.meeting`): one
 * record per meeting, computed by the role planned first from where and when
 * every role sets out, and read by every other role while it lies ahead of its
 * own start. A partner's earlier actions, those that reach this action's
 * start, are placed before the record is computed, so each role sets out when
 * its own earlier actions end and the contact waits for the later arrival
 * (`motionMeeting`), as a handshake or a high five meets when the slower hand
 * arrives. Each role states whether a seat bears it then
 * (`motionMeeting.IRole.seated`): this role from its entry's supports,
 * a partner from the seat window its placed action holds open at that second.
 */

/**
 * The meeting reader of one placed action.
 * Parameter self: The performance's state.
 * Parameter subject: The action's performer.
 * Parameter body: The performer's body.
 * Parameter entry: The state the action is entered from.
 * Parameter start: The film second of the action's time zero.
 * Parameter family: The action's family, whose skill each role reads.
 * Parameter meetings: The performance's meeting records, indexed.
 * Returns: The reader.
 */
export function reader(
  self: IHumanPerformanceState,
  subject: string,
  body: IAutoMovieMotionHumanBody,
  entry: IAutoMovieMotionHumanEntryState,
  start: number,
  family: AutoMovieMotionHumanActionKey,
  meetings: HumanMeetingIndex,
): IAutoMovieMotionHumanActionContext["meeting"] {
  // Each role's skill for this family, so a kind's timing reads every
  // role's approach at its own performer's skill whichever role plans.
  function skill(
    person: IAutoMovieMotionHumanSegment.IPerson,
  ): IAutoMovieMotionHumanSkill {
    return humanPerformanceStyleSkill(person.performer, family, person.skill);
  }
  function own(role: string): IAutoMovieMotionMeetingRole {
    return {
      name: role,
      subject,
      body,
      posture: entry.posture,
      bones: body.poseResolution.resolveMap(entry.pose),
      seated: entry.supports.some(
        (s: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
          s.kind === "seat",
      ),
      entry: { posture: entry.posture, pose: entry.pose },
      skill: skill(readHumanPerformancePerson(self, subject)),
      start,
    };
  }
  return (
    kind: IAutoMovieMotionMeetingKind,
    role: string,
    partner?: ReaderPartner,
    window?: IAutoMovieMotionMeeting.IWindow,
  ): IAutoMovieMotionMeeting.IResult => {
    const context: IReaderContext = { start };
    const others: readonly IPartnerType[] =
      partner === undefined ? [] : "subject" in partner ? [partner] : partner;
    if (others.length === 0)
      return prepareMotionMeeting(kind)([own(role)], context, window);

    // The role planned first computes the meeting; every other reads
    // that record while it still lies ahead of its own start.
    const cast: readonly string[] = humanPerformanceMeetingCast([
      subject,
      ...others.map((o: IPartnerType): string => o.subject),
    ]);
    function reused(): IAutoMovieMotionMeeting | undefined {
      const kept:
        | IAutoMovieMotionHumanPerformanceState.IMeetingRecord
        | undefined = meetings.last(kind.name, cast, window);
      return kept !== undefined &&
        kept.subject !== subject &&
        kept.meeting.instants.relax > start
        ? kept.meeting
        : undefined;
    }
    const early: IAutoMovieMotionMeeting | undefined = reused();
    if (early !== undefined) return { success: true, value: early };
    const errors: IAutoMovieMotionError[] = others
      .filter(({ subject }) => findHumanPerson(self, subject) === undefined)
      .map(({ subject }) => toHumanMotionError({
        kind: "participant",
        axis: "performer",
        value: subject,
        feasible: { kind: "alternatives", values: self.people.map(({ performer }) => performer.subject) },
        reason: `the performance has no performer named ${subject}`,
        fix: `name one of the performance's performers, or add ${subject} to them`,
      }, start));
    if (errors.length > 0) return { success: false, value: null, errors };
    // A partner whose part starts before this action plans the meeting in
    // that part, reading this role where its placed actions end, and this
    // role reads that record; otherwise this role computes it.
    const placed: ReturnType<typeof humanPerformanceMeetingPlace> =
      humanPerformanceMeetingPlace(self, others, start);
    if (!placed.success) return placed;
    const planned: IAutoMovieMotionMeeting | undefined = reused();
    if (planned !== undefined) return { ...placed, value: planned };
    const meeting: IAutoMovieMotionMeeting.IResult = prepareMotionMeeting(kind)(
      [
        own(role),
        ...others.map(
          (
            other: IAutoMovieMotionHumanActionContext.IPartner,
          ): IAutoMovieMotionMeetingRole => {
            const time: number = humanPerformanceMeetingPrepareSetsOut(
              self,
              other.subject,
            )(start);
            const person: IAutoMovieMotionHumanSegment.IPerson =
              readHumanPerformancePerson(self, other.subject);
            const body: IAutoMovieMotionHumanBody = person.performer.body;
            // Both entry forms and their bones describe one displayed frame.
            const { posture, pose }: IHumanFrame =
              prepareReadHumanFrame(person)(time);
            return {
              name: other.role,
              subject: other.subject,
              body,
              posture,
              bones: body.poseResolution.resolveMap(pose),
              start: time,
              seated: humanPerformanceMeetingPrepareSeated(person.segments)(time),
              entry: { posture, pose },
              skill: skill(person),
            };
          },
        ),
      ],
      context,
      window,
    );
    if (meeting.success)
      meetings.push({ act: kind.name, cast, window, subject, meeting: meeting.value });
    return withContactWarnings(meeting, placed);
  };
}
