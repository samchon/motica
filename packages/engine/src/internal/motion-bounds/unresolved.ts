import type {
  IAutoMovieMotionInterval,
  IAutoMovieResolveContactEvents,
} from "@automovie/interface";

import { unresolvedContinuousContact } from "../continuous-contact/unresolvedContinuousContact";
import type { Result } from "./Result";

export function unresolved(
  window: IAutoMovieMotionInterval,
  reason: IAutoMovieResolveContactEvents.IContinuousIssue["reason"],
): Result {
  return unresolvedContinuousContact([{ pair: 0, window: { ...window }, reason }]);
}
