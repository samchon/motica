import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { prepareBaseLower } from "../action-preparation/prepareBaseLower";
import { admitExpectedHumanBase } from "../entry-support/expectHumanBase";

/**
 * Lower from standing so a palm reaches a low point, then stand upright.
 */
export function baseLower<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILower<Instant>,
): ReturnType<typeof prepareBaseLower<Instant>> {
  const admitted: ReturnType<typeof admitExpectedHumanBase> = admitExpectedHumanBase(context, "standing");
  if (!admitted.success) return admitted;
  return prepareBaseLower(context, props);
}
