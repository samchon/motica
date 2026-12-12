import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import type { HumanThreadInput } from "../apparel/overhead/HumanThreadInput";
import type { IHumanThreadMeasure } from "../apparel/overhead/IHumanThreadMeasure";
import { measureWardrobeFoot } from "./measureWardrobeFoot";
import { readHumanReachFootwear as footwear } from "./readHumanReachFootwear";

/** Measure the admitted seated exchange on its natural clock. */
export function measureHumanReachFootwear(
  context: IAutoMovieMotionHumanActionContext,
  props: HumanThreadInput,
): IAutoMovieResult<IHumanThreadMeasure, IAutoMovieMotionError, null> {
  const bound = footwear(context, props);
  if (!bound.success) return bound;
  const { context: staged, foot, hand, remove } = bound.value;
  return measureWardrobeFoot(staged, foot, hand, remove);
}
