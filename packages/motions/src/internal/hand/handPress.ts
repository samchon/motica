import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import { pressing } from "./pressing";

/**
 * Presses one fingertip down on a key or a button and lets it back up, while
 * the arm holds the hand over it.
 */
export function handPress<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IPress<Instant>,
): ReturnType<typeof pressing<Instant>> {
  return pressing(
    context,
    props,
    [{ digit: props.digit, target: props.target, travel: props.travel }],
    "",
    props.drive,
    "AutoMovieMotionHumanHand.press",
  );
}
