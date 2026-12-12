import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareStepFollowWindow } from "../secondary-follow/prepareStepFollowWindow";
import type { IHumanMeetingLinkedFollow } from "./IHumanMeetingLinkedFollow";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Prepare the follower on a complete leader walk before fitting its hands. */
export function prepareHumanMeetingLinkedFollow<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanMeeting.ILink<Instant>,
  start: number,
  end: number,
): IAutoMovieResult<IHumanMeetingLinkedFollow, IAutoMovieMotionError, null> {
  if (props.anchor === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "role",
      value: props.role,
      feasible: { kind: "alternatives", values: ["lead"] },
      reason: "linked following needs an anchor with the leader's timed footfalls",
      fix: "supply the leader's placed walk or use lead for an independent travel base",
    });
  const response: IAutoMovieMotionHumanVariation.IReacted | undefined = props.delay === undefined
    ? AutoMovieMotionHumanVariation.reaction(context, {
        sense: "touch",
        stimulus: `meeting.link.${props.partner}.${props.anchor}`,
      })
    : undefined;
  const admittedDelay: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "delay",
    props.delay ?? response!.delay,
    { kind: "range", minimum: 0, maximum: null, unit: "s" },
  );
  if (!admittedDelay.success) return admittedDelay;
  const delay: number = admittedDelay.value;
  const prepared: ReturnType<typeof prepareStepFollowWindow> = prepareStepFollowWindow(
    context,
    {
      partner: props.partner,
      anchor: props.anchor,
      start,
      delay,
      holdEnd: end,
      actionEnd: props.phases.end,
    },
  );
  if (!prepared.success) return prepared;
  const part: IAutoMovieMotionHumanPreparedPart = prepared.value;
  return {
    success: true,
    value: {
      part: {
        ...part,
        tracks: part.tracks.map(
          (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack =>
            ({ ...track, end: Infinity }),
        ),
        variations: [...part.variations, ...(response?.uses ?? [])],
      },
      delay,
    },
    ...(prepared.warnings === undefined ? {} : { warnings: prepared.warnings }),
  };
}
