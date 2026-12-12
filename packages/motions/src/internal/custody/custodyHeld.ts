import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { readMotionHumanHeld } from "../compose/motionHumanHeld";

/**
 * Which hand holds a prop as the action enters, and how: the hand, the prop's
 * frame in the hand's grip frame, and since when.
 */
export function custodyHeld(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IHeld,
): IAutoMovieResult<IAutoMovieMotionHumanCustody.ICustody | null, IAutoMovieMotionError, null> {
  const side: AutoMovieHumanSide | undefined =
    context.entry.holds.right === props.prop
      ? "right"
      : context.entry.holds.left === props.prop
        ? "left"
        : undefined;
  if (side === undefined) return { success: true, value: null };
  const held: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(context, side, props.prop);
  if (!held.success) return held;
  return {
    ...held,
    value: { subject: context.subject, side, offset: held.value.frame, start: 0 },
  };
}
