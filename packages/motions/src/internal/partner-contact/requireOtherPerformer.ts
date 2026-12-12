import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Admit a distinct performer for a partner-only action.
 *
 * @param subject The performer taking the action.
 * @param partner The requested other performer.
 * @param reason The action-specific reason the roles cannot coincide.
 * @param filmTime The occurrence's second on the film.
 */
export function requireOtherPerformer(
  subject: string,
  partner: string,
  reason: string,
  filmTime?: number,
): IAutoMovieResult<null, IAutoMovieMotionError> {
  if (partner === subject)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "partner",
      value: partner,
      reason,
      fix: "name another performer as the partner",
    }, filmTime);
  return { success: true, value: null };
}
