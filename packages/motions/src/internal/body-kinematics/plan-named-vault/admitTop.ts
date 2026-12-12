import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";
import { refusal as crossingSurfaceRefusal } from "../../terrain/crossing-surface/refusal";
import type { ITop as IPlanNamedVaultTop } from "./ITop";

/**
 * Require a top ahead within a leg length and below half the hip height.
 */
export function admitTop(
  context: IAutoMovieMotionHumanActionContext,
  deck: IPlanNamedVaultTop,
  hip: number,
  id: string,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (
    deck.near <= 0 ||
    deck.near > hip ||
    deck.height <= 0 ||
    deck.height > 0.5 * hip
  )
    return crossingSurfaceRefusal(
      context,
      "over.point",
      id,
      "the raised support is outside the hand-and-foot crossing range",
    );
  return { success: true, value: undefined };
}
