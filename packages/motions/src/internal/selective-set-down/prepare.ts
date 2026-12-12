import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSelectiveSetDown,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";

export function prepare(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSelectiveSetDown.IStage>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const placement: ReturnType<typeof AutoMovieMotionHumanCustody.prepareSelectivePlacement> =
    AutoMovieMotionHumanCustody.prepareSelectivePlacement(context, context.params);
  if (!placement.success) return placement;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...placement.value,
    parts: [],
    interrupts: {},
  });
  return placement.warnings === undefined ? prepared
    : { ...prepared, warnings: [...placement.warnings, ...(prepared.warnings ?? [])] };
}
