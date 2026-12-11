import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { prepareHumanBaseFly } from "../prepared-tracks/prepareHumanBaseFly";

/**
 * Carry the body through the air along a route, as on a wire.
 */
export function baseFly<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IFly<Instant>,
): ReturnType<typeof prepareHumanBaseFly> {
  return prepareHumanBaseFly(
    context,
    props,
    AutoMovieMotionHumanBase.entered(context, props),
  );
}
