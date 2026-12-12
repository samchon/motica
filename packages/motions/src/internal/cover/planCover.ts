import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCover,
} from "@automovie/interface";

import { coverBreach } from "./coverBreach";
import { coverPeek } from "./coverPeek";
import { coverSidle } from "./coverSidle";
import { coverWindow } from "./coverWindow";

/**
 * Prepare a cover move by its kind: a peek past a wall's end, a sidle along its
 * face, a crouched pass under a window, or a breach of a door. A peek composes
 * a stationary act, and the sidle and window passage use the travelling base.
 * Parameter context: The action's context.
 * Returns: The prepared move.
 * Refuses from the selected move when its geometry does not fit.
 */
export function planCover(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCover.IParams>,
): ReturnType<typeof coverSidle> {
  const p: IAutoMovieMotionHumanCover.IParams = context.params;
  switch (p.kind) {
    case "peek":
      return coverPeek(context, p);
    case "sidle":
      return coverSidle(context, p);
    case "window":
      return coverWindow(context, p);
    case "breach":
      return coverBreach(context, p);
  }
}
