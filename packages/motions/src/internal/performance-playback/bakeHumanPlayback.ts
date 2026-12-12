import type {
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSimulationWindow,
  IAutoMoviePerformanceMode,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../law/AutoMovieMotionHumanRefusal";
import { warnHumanRefusal } from "../human-refusal-diagnostics/warnHumanRefusal";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanSimulationReading } from "../simulation-playback/IHumanSimulationReading";
import { bakeHumanSimulationWindow } from "../simulation-playback/bakeHumanSimulationWindow";

/**
 * Append the new bake only after the solver completes its window.
 *
 * The copy shares the placed performance, which depends on the authored input
 * alone, and differs only in its baked windows: the immutable model and the
 * per-window data stay apart, as MuJoCo shares one `mjModel` between the
 * `mjData` states that step it (mujoco/include/mujoco/mjmodel.h, mjdata.h).
 */
export async function bakeHumanPlayback<Performance>(
  performance: IAutoMovieMotionHumanPerformance.IView,
  state: IHumanPerformanceState,
  input: IAutoMovieMotionHumanPerformance.IInput,
  windows: readonly IHumanSimulationReading[],
  window: IAutoMovieMotionHumanSimulationWindow,
  mode: IAutoMoviePerformanceMode,
  create: new (
    input: IAutoMovieMotionHumanPerformance.IInput,
    windows: readonly IHumanSimulationReading[],
    resolved: IHumanPerformanceState,
  ) => Performance,
): Promise<Performance> {
  try {
    const reading: IHumanSimulationReading =
      await bakeHumanSimulationWindow(performance, state, window, mode);
    return new create(input, [...windows, reading], state);
  } catch (error) {
    if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
    warnHumanRefusal(error);
    return new create(input, windows, state);
  }
}
