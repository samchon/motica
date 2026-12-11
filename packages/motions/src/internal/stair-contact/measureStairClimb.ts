import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDefaults,
} from "../../authoring/AutoMovieMotionHumanDefaults";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { climbStairsStepTiming } from "./climbStairsStepTiming";

/** Measure the flight and its final settle in seconds. */
export function measureStairClimb(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IClimbing,
): IAutoMovieResult<IAutoMovieMotionHumanStep.IClimbed, IAutoMovieMotionError, null> {
  const timed: ReturnType<typeof climbStairsStepTiming> = climbStairsStepTiming(
    context.body,
    props,
  );
  if (!timed.success) return humanValidationFailure(context, timed.errors);
  const settle: number = AutoMovieMotionHumanDefaults.number(context, {
    key: "stairs.settle",
  }).value;
  return {
    success: true,
    value: {
      steps: timed.value.steps,
      duration: timed.value.steps * timed.value.period,
      settle: settle * timed.value.period,
    },
  };
}
