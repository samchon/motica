import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
} from "@automovie/interface";

import {
  prepareHumanMeetingLink,
} from "../meeting-contacts/prepareHumanMeetingLink";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit a prepared link or fit the requested partner hold. */
export function readHumanMeetingLinkPart<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props:
    | IAutoMovieMotionHumanMeeting.ILink<Instant>
    | IAutoMovieMotionHumanMeeting.ILinkPairPart,
): ReturnType<typeof prepareHumanMeetingLink<Instant>> {
  if ("pair" in props) {
    const { leader, follower } = props.pair;
    const role: IAutoMovieMotionHumanMeeting.IPreparedLinkRole =
      context.subject === leader.subject ? leader : follower;
    if (
      role.subject !== context.subject ||
      role.body !== context.body ||
      role.offset !== context.offset
    )
      return refuseHumanMotion({
        kind: "participant",
        axis: "pair",
        value: context.subject,
        reason: "the link was prepared for two specific bodies on their action clocks",
        fix: "prepare the link pair with these two action entries",
      });
    return { success: true, value: role.part };
  }
  return prepareHumanMeetingLink(context, props);
}
