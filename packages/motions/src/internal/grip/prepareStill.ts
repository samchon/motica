import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanReach,
} from "@automovie/interface";

import { prepareCarriedBy } from "./prepareCarriedBy";
import { rests } from "./rests";

/**
 * Whether a later stage keeps the prop just gripped where the hand closed on
 * it: a held stage on a fixed world frame whose motion of the prop is none.
 */
export function prepareStill<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  stage: IAutoMovieMotionHumanReach.IStage<Instant>,
  prop: string,
): (t: number) => IAutoMovieResult<boolean, IAutoMovieMotionError, null> {
  const carried: ReturnType<typeof prepareCarriedBy> = prepareCarriedBy(context, stage, prop);
  return (t: number): IAutoMovieResult<boolean, IAutoMovieMotionError, null> => {
    const motion: ReturnType<typeof carried> = carried(t);
    if (!motion.success) return motion;
    return { ...motion, value: motion.value !== undefined && rests(motion.value) };
  };
}
