import type { AutoMovieEngineMotionCycle } from "@automovie/engine";

import type { AutoMovieMotionCrab } from "../../../legged/AutoMovieMotionCrab";
import { prepareStride } from "../invertebrate-motion/prepareStride";

/**
 * Time a metachronal stepping wave from the hind pair to the front.
 *
 * @see {@link AutoMovieEngineMotionCycle.metachronal} for the gait table.
 * @see {@link AutoMovieEngineMotionCycle.prepareFromTime} for time bounds.
 */
export function metachronal(props: AutoMovieMotionCrab.IMetachronal): AutoMovieMotionCrab.IResult {
  const { pairs, duty, lag, opposition, ...clock }: AutoMovieMotionCrab.IMetachronal = props;
  return prepareStride(clock, { pairs, duty, lag, opposition });
}
