import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import type { IStraightDigit } from "./IStraightDigit";
import { pressWristReader } from "./pressWristReader";
import { straightDigits } from "./straightDigits";

/**
 * Prepares where the wrist stands for a press: the hand turned as given, the pressing
 * digit straight, its surface over the site at the hover height and advanced
 * along the digit by what its swing down to the site's bottom shortens its
 * reach.
 */
export function handPreparePressWrist(
  body: IAutoMovieMotionHumanBody,
  props: IAutoMovieMotionHumanHand.IPressWrist,
): ReturnType<typeof pressWristReader> {
  const digits: readonly IStraightDigit[] = straightDigits(
    body,
    props.side,
    props.rotation,
  );
  return pressWristReader(digits, props);
}
