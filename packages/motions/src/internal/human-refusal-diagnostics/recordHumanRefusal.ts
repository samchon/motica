import type {
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { toHumanMotionError } from "./toHumanMotionError";
import type { HumanMotionAbort } from "./humanMotionAbort";

/** Record during preparation; a reader without a collector propagates the refusal. */
export function recordHumanRefusal(
  state: Pick<IHumanPerformanceState, "diagnostics">,
  refusal: HumanMotionAbort,
  filmTime?: number,
  point?: IAutoMovieVector3,
  severity?: IAutoMovieMotionError["severity"],
): void {
  if (state.diagnostics === undefined || refusal.structural === true)
    throw refusal;
  if (refusal.findings !== undefined) {
    for (const finding of refusal.findings)
      state.diagnostics.push(toHumanMotionError(finding.refusal, finding.time ?? filmTime, finding.point ?? point, severity));
    return;
  }
  state.diagnostics.push(toHumanMotionError(refusal, filmTime, point, severity));
}
