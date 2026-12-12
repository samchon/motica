import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSideDrumStrike,
} from "@automovie/interface";

import { prepareHumanPercussionStroke } from "./prepareHumanPercussionStroke";

/**
 * Stage a held stick's full stroke on the side drum.
 *
 * @see https://ae.vicfirth.com/wp-content/uploads/FA-Drumset-Lessons-1-2.pdf
 */
export function prepareHumanSideDrumStrike(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSideDrumStrike>,
): ReturnType<typeof prepareHumanPercussionStroke> {
  const { drum, hand, stick }: IAutoMovieMotionHumanSideDrumStrike =
    context.params;
  return prepareHumanPercussionStroke(
    context,
    hand,
    stick,
    drum,
    "head",
    "drum",
  );
}
