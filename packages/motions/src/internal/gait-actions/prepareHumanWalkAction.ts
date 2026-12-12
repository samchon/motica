import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { GAIT_YIELDS } from "../locomotion/GAIT_YIELDS";
import { walkCuts } from "../locomotion/walkCuts";

/** Prepare the authored walk with its footfalls, cuts and available overlays. */
export function prepareHumanWalkAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWalkParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const walk: ReturnType<typeof AutoMovieMotionHumanStep.prepareWalk> = AutoMovieMotionHumanStep.prepareWalk(context, context.params);
  if (!walk.success && walk.value === null) return { ...walk, value: null };
  const { phases, base } = walk.value!;
  return prepareHumanSupportedAction(context, phases, { ...walk, value: base }, (admitted) =>
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      interrupts: walkCuts,
      yields: GAIT_YIELDS,
      phases,
      base: admitted,
      parts: [],
    }));
}
