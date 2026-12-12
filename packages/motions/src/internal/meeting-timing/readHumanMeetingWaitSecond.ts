import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanVariation,
} from "../../authoring/AutoMovieMotionHumanVariation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the other action's or entity's event on the entering action clock. */
export function readHumanMeetingWaitSecond(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanMeeting.IWait,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  // Keyed by the partner's event, so waits on two events draw apart.
  const delay: number =
    props.delay ??
    AutoMovieMotionHumanVariation.reaction(context, {
      stimulus: `${props.partner}.${props.event}`,
    }).delay;
  const placed: ReturnType<IAutoMovieMotionHumanActionContext["action"]> = context.action(props.partner);
  if (!placed.success) {
    if (context.entity === undefined || placed.errors.some((error): boolean => error.source !== undefined))
      return placed;
    const time: number | undefined = context.entity(props.partner).instant(
      props.event,
    );
    if (time === undefined)
      return refuseHumanMotion({
        kind: "participant",
        axis: "partner",
        value: props.event,
        reason: `the entity ${props.partner}'s plan names no instant "${props.event}"`,
        fix: "wait on one of the entity plan's instants",
      });
    return { success: true, value: time + delay - context.offset };
  }
  const partner: IAutoMovieMotionHumanPlacedAction = placed.value;
  const realized: readonly IAutoMovieMotionEvent[] = partner.motion.events.filter(
    ({ time }): boolean => partner.entryTime <= partner.offset + time && partner.offset + time <= partner.end,
  );
  const event: IAutoMovieMotionEvent | undefined = realized.find(
    (candidate: IAutoMovieMotionEvent): boolean =>
      candidate.name === props.event,
  );
  if (event === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: props.event,
      feasible: {
        kind: "alternatives",
        values: realized.map(
          (candidate: IAutoMovieMotionEvent): string => candidate.name,
        ),
      },
      reason: `the partner's ${partner.name} has no event "${props.event}"`,
      fix: "wait on one of the partner action's events",
    });
  return {
    success: true,
    value: partner.offset + event.time + delay - context.offset,
    ...(placed.warnings === undefined ? {} : { warnings: placed.warnings }),
  };
}
