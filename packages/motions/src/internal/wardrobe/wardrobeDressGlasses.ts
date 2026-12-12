import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import { prepareWardrobeHeadwearItem } from "./prepareWardrobeHeadwearItem";

/**
 * Put held glasses onto the bridge of the nose.
 */
export function wardrobeDressGlasses(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IDressRow>,
): ReturnType<typeof prepareWardrobeHeadwearItem> {
  return prepareWardrobeHeadwearItem(context, "glasses");
}
