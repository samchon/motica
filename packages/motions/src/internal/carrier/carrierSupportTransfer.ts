import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanSupportTransfer,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanStep,
} from "../../authoring/index";
import { DOCK_CUTS } from "./DOCK_CUTS";

/**
 * Take two short steps between named, level carrier surfaces.
 */
export function carrierSupportTransfer(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupportTransfer>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const dock: ReturnType<typeof AutoMovieMotionHumanStep.dock> = AutoMovieMotionHumanStep.dock(context, {
    ...context.params,
    cues: {
      leadToeOff: "leadToeOff",
      leadContact: "leadContact",
      trailToeOff: "trailToeOff",
      trailContact: "trailContact",
    },
  });
  if (!dock.success) return dock;
  const { phases, base }: typeof dock.value = dock.value;
  const placed: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [],
    decisive: "trailContact",
    family: "supportTransfer",
    interrupts: DOCK_CUTS,
  });
  return dock.warnings === undefined ? placed : { ...placed, warnings: [...dock.warnings, ...(placed.warnings ?? [])] };
}
