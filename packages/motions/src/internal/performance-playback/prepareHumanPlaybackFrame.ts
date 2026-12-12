import type {
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance,
} from "@automovie/interface";

import {
  prepareHumanPerformanceDisplay,
} from "../human-performance-reading/display/prepareHumanPerformanceDisplay";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanSimulationReading } from "../simulation-playback/IHumanSimulationReading";
import { prepareShownHumanPlaybackPose } from "./prepareShownHumanPlaybackPose";

/** Bind a display demand with the same baked overlays as individual readers. */
export function prepareHumanPlaybackFrame(
  state: IHumanPerformanceState,
  windows: readonly IHumanSimulationReading[],
  end: number,
  demand: IAutoMovieMotionHumanPerformance.IDisplayDemand,
): IAutoMovieResult<
  IAutoMovieMotionHumanPerformance.IDisplayReader,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformance.IDisplayReader | null
> {
  return prepareHumanPerformanceDisplay(state, end, demand, (subject) =>
    prepareShownHumanPlaybackPose(windows, subject),
  );
}
