import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanWardrobe } from "../../dressing/AutoMovieMotionHumanWardrobe";
import { prepareWardrobeHeadwearItem } from "./prepareWardrobeHeadwearItem";

/**
 * Put a held hat onto the crown.
 */
export function wardrobeDressHat(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWardrobe.IDressRow>,
): ReturnType<typeof prepareWardrobeHeadwearItem> {
  return prepareWardrobeHeadwearItem(context, "hat");
}
