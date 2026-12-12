import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanVariationProfile,
} from "@automovie/interface";

import { prepareHumanVariationProfile } from "../seeded-variation/prepareHumanVariationProfile";

/**
 * Read a body type's gait, stoop, width, speed and proportions.
 */
export function variationProfile(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanVariationProfile,
): ReturnType<typeof prepareHumanVariationProfile> {
  return prepareHumanVariationProfile(context.body, props);
}
