import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDress,
} from "@automovie/interface";

import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import { prepareWardrobeHeadwear } from "./prepareWardrobeHeadwear";

/** Bind the named headwear row before preparing its custody transfer. */
export function prepareWardrobeHeadwearItem(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IDressRow>,
  item: IAutoMovieMotionHumanDress.IParams["item"],
): ReturnType<typeof prepareWardrobeHeadwear> {
  return prepareWardrobeHeadwear({
    ...context,
    params: { ...context.params, item },
  });
}
