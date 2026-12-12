import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";

/**
 * Sit down from standing onto a seat.
 */
export function baseSitDown<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ISitDown<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const entry: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "standing");
  if (!entry.success) return entry;
  const { commit, contact } = props.times;
  const timing: IAutoMovieMotionHumanBase.ISeatClock = {
    ...(commit === undefined ? {} : { commit: props.phases.time(commit) }),
    ...(contact === undefined ? {} : { contact: props.phases.time(contact) }),
    seated: props.phases.time(props.times.seated),
    end: props.phases.end,
  };
  const seating = AutoMovieMotionHumanBase.prepareSeating(
    context,
    {
      seat: props.seat,
      ...(props.back === undefined ? {} : { back: props.back }),
      ...(props.legs === undefined ? {} : { legs: props.legs }),
    },
    timing,
  );
  return seating.success
    ? { ...seating, value: seating.value.part }
    : { ...seating, value: seating.value?.part ?? null };
}
