import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import type {
  AutoMovieMotionHumanLocomotion,
} from "../../locomotion/AutoMovieMotionHumanLocomotion";
import { TRAVEL_STAND_AT_END } from "./TRAVEL_STAND_AT_END";
import { prepareHumanTravelClock } from "./prepareHumanTravelClock";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";

/** Plan the gait within a fixed travel and terminal stance window. */
export function prepareHumanTravelAction(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLocomotion.ITravel>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const clock: ReturnType<typeof prepareHumanTravelClock> = prepareHumanTravelClock(context, context.params);
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const { seconds: _seconds, wait: _wait, hold: _hold, ...request }: AutoMovieMotionHumanLocomotion.ITravel =
    context.params;
  const travel: ReturnType<typeof AutoMovieMotionHumanStep.locomote> = AutoMovieMotionHumanStep.locomote(context, {
    ...request,
    phases,
    start: "move",
    end: "hold",
  });
  return prepareHumanSupportedAction(
    context,
    phases,
    withContactWarnings(travel, clock),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =>
    AutoMovieMotionHumanAuthoring.prepareResult(context, {
      interrupts: TRAVEL_STAND_AT_END,
      phases,
      base,
      parts: [],
    }));
}
