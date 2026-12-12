import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanTrace } from "../../authoring/AutoMovieMotionHumanTrace";
import { prepareHumanTraceSwipe } from "../trace-placement/prepareHumanTraceSwipe";

/**
 * Slide the index pad along the centreline of a fixed screen.
 */
export function traceSwipe<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: AutoMovieMotionHumanTrace.ISwipe<Instant>,
): ReturnType<typeof prepareHumanTraceSwipe> {
  const [start, end] = props.at;
  const travel: readonly [number, number] | undefined =
    props.travel === undefined
      ? undefined
      : [
          props.phases.time(props.travel[0]),
          props.phases.time(props.travel[1]),
        ];
  return prepareHumanTraceSwipe(context, {
    screen: props.screen,
    side: props.side,
    from: props.from,
    to: props.to,
    start: props.phases.time(start),
    end: props.phases.time(end),
    duration: props.phases.end,
    ...(travel === undefined ? {} : { travel }),
  });
}
