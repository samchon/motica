import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { prepareHumanShuffle } from "../locomotion-shuffle/prepareHumanShuffle";

/** Prepare a lateral shuffle, preserving the foot-path findings. */
export function stepShuffleResult<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IShuffle<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const clearance: ReturnType<typeof AutoMovieMotionHumanDefaults.number> = AutoMovieMotionHumanDefaults.number(context, { key: "step.clearance" });
  const shuffled: ReturnType<typeof prepareHumanShuffle> = prepareHumanShuffle(context, props, clearance.value);
  if (!shuffled.success && shuffled.value === null) return shuffled;
  return { ...shuffled, value: { ...shuffled.value!, defaults: [clearance.use] } };
}
