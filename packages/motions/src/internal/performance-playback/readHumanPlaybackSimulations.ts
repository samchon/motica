import type {
  IAutoMovieMotionHumanSimulation,
} from "@automovie/interface";

import type { IHumanSimulationReading } from "../simulation-playback/IHumanSimulationReading";

/** Return published simulation records in bake order. */
export function readHumanPlaybackSimulations(
  windows: readonly IHumanSimulationReading[],
): readonly IAutoMovieMotionHumanSimulation[] {
  return windows.flatMap(({ record }) => record === null ? [] : [record]);
}
