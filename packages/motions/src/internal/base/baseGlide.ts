import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";
import { prepareBaseGlide } from "../surface-glide/prepareBaseGlide";

/**
 * Glide on moving deck sites or along a path on worn runners.
 */
export function baseGlide<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IGlide<Instant>,
): ReturnType<typeof prepareBaseGlide<Instant>> {
  const entry = admitExpectedHumanBase(context, "standing");
  if (!entry.success) return entry;
  return prepareBaseGlide(context, props);
}
