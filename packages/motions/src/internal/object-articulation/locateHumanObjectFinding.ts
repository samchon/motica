import type {
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Keep the model's original finding at the instant its material was read. */
export function locateHumanObjectFinding(
  source: IAutoMovieArchetypeError,
  filmTime: number,
  point?: IAutoMovieVector3,
): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: source.kind === "affordance" || source.kind === "site" ? "affordance" : "parameter",
    axis: source.path,
    value: source.value,
    feasible: source.feasible,
    reason: source.reason,
    fix: source.fix,
    source,
  }, source.location?.filmTime ?? filmTime, source.location?.point ?? point, source.severity);
}
