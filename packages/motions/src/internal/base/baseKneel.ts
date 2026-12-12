import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { prepareHeldBase } from "../entry-support/prepareHeldBase";

/**
 * Stay kneeling for the whole act, exactly as the body knelt.
 */
export function baseKneel(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IProps<string>,
): ReturnType<typeof prepareHeldBase> {
  return prepareHeldBase(context, props, "kneeling");
}
