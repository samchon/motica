import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
} from "@automovie/interface";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { prepareHumanFootwork } from "../prepared-tracks/prepareHumanFootwork";

/**
 * Step the feet onto declared footfalls, in place or along a short trajectory.
 *
 * A hand that holds a prop at the entry keeps it: the base leaves that arm and
 * hand to the custody that holds them, as `Base.stand` does.
 */
export function baseFootwork<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IFootwork<Instant>,
): ReturnType<typeof prepareHumanFootwork<Instant>> {
  return prepareHumanFootwork(
    context,
    props,
    AutoMovieMotionHumanBase.entered(context, props),
  );
}
