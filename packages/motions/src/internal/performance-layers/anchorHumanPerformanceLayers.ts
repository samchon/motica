import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanLayerSource,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { early } from "./anchor-human-performance-layers/early";
import { createHumanLayerInstants } from "./createHumanLayerInstants";
import { findHumanLayer } from "./findHumanLayer";
import { readHumanLayerAnchors } from "./readHumanLayerAnchors";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Preplace anchors that use film seconds or declared cue tracks. Windows that
 * depend on actions keep empty cue lists until those actions are placed.
 * A duplicate name leaves the earlier binding and unrelated layers intact.
 */
export function anchorHumanPerformanceLayers(
  self: IHumanPerformanceState,
): IAutoMovieResult<readonly IAutoMovieMotionHumanPerformanceState.ILayersOf[], IAutoMovieMotionError> {
  const layered: IAutoMovieMotionHumanPerformanceState.ILayersOf[] = [];
  const errors: IAutoMovieMotionError[] = [];
  for (const { subject, layers } of self.layered) {
    const own: IAutoMovieMotionHumanPerformanceState.ILayerState[] = [];
    layered.push({ subject, layers: own });
    for (const layer of layers) {
      const scheduled: IAutoMovieMotionHumanLayerSource = layer.source;
      if (scheduled.type === "wholeFilm" || scheduled.anchor === undefined) {
        own.push(layer);
        continue;
      }
      if (
        findHumanLayer({ layered }, scheduled.anchor) !== undefined ||
        self.cues[scheduled.anchor] !== undefined
      ) {
        errors.push(toHumanMotionError({
          kind: "parameter",
          performer: subject,
          axis: "layers",
          value: scheduled.anchor,
          reason: `the layer anchor ${scheduled.anchor} is already the name of another layer or of a cue track (in use: ${[...readHumanLayerAnchors({ layered }), ...Object.keys(self.cues)].join(", ")})`,
          fix: "give every anchored layer a name of its own, different from every cue track's",
        }));
        continue;
      }
      const start: number | undefined = early(self, scheduled.start, 0);
      const end: number | undefined = early(self, scheduled.end, undefined);
      own.push({
        source: scheduled,
        cues:
          start === undefined || end === undefined
            ? []
            : createHumanLayerInstants(start, end, scheduled.fade),
      });
    }
  }
  return errors.length === 0
    ? { success: true, value: layered }
    : { success: false, value: layered, errors };
}
