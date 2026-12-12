import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";

/**
 * Bind a cue reader to the performance's live tracks. A missing track offers
 * the known names and locates the refusal at the author's reading parameter.
 */
export function prepareHumanPlaceCue(
  self: IHumanPerformanceState,
  named: (id: string, otherwise: string) => string,
): (track: string) => IAutoMovieResult<readonly IAutoMovieScheduleCue[], IAutoMovieMotionError, null> {
  return (track: string): IAutoMovieResult<readonly IAutoMovieScheduleCue[], IAutoMovieMotionError, null> => {
    const cues: readonly IAutoMovieScheduleCue[] | undefined = self.cues[track];
    if (cues === undefined)
      return refuseHumanMotion({
        kind: "participant",
        axis: named(track, "cue"),
        value: track,
        feasible: {
          kind: "alternatives",
          values: Object.keys(self.cues),
        },
        reason: `the performance has no cue track named ${track}`,
        fix: "name one of the performance's cue tracks, or give the performance that track in its cues",
      });
    return { success: true, value: cues };
  };
}
