import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCut } from "../../authoring/AutoMovieMotionHumanCut";
import { AutoMovieMotionHumanGuard } from "../../authoring/AutoMovieMotionHumanGuard";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Prepares the guard's ordered footwork and its interruption windows. */
export function prepareHumanStrikeStep(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStep.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const step: ReturnType<typeof AutoMovieMotionHumanGuard.prepareStep> = AutoMovieMotionHumanGuard.prepareStep(context);
  if (!step.success) {
    if (step.value === null) return { ...step, value: null };
    const retained: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> =
      AutoMovieMotionHumanAuthoring.prepareResult(context, step.value);
    return withContactWarnings({
      ...retained,
      success: false,
      errors: [...step.errors, ...(retained.success ? [] : retained.errors)],
    }, step);
  }
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...step.value,
    interrupts: AutoMovieMotionHumanCut.table({
      rows: [
        { target: "step", window: "anytime", blend: 0.1 },
        { target: "guard", window: "anytime", blend: 0.15 },
        { target: "punch", window: "anytime", blend: 0.1 },
        { target: "kick", window: "anytime", blend: 0.1 },
        { target: "defend", window: "anytime", blend: 0.1 },
        { target: "knee", window: "anytime", blend: 0.1 },
        { target: "closeStrike", window: "anytime", blend: 0.1 },
        { target: "footStrike", window: "anytime", blend: 0.1 },
      ],
    }),
    family: "step",
  }), step);
}
