import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { prepareHeldBase } from "../entry-support/prepareHeldBase";

/**
 * Stay seated for the whole act, exactly as the body sat down.
 */
export function baseSeat(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IProps<string>,
): ReturnType<typeof prepareHeldBase> {
  return prepareHeldBase(context, props, "seated");
}
