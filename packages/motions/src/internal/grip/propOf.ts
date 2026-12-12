import type { IAutoMovieMotionError, IAutoMovieMotionFrameTargetSite, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the subject named by a gripped site. */
export function propOf(target: IAutoMovieMotionFrameTargetSite, filmTime?: number): IAutoMovieResult<string, IAutoMovieMotionError, null> {
  if (target.entity !== undefined) return { success: true, value: target.entity };
  return refuseHumanMotion({
    kind: "reach",
    axis: "affordance",
    value: target.site,
    feasible: null,
    reason: "the site names no prop, so no affordance can be read",
    fix: "give the prop's subject as target.entity",
  }, filmTime);
}
