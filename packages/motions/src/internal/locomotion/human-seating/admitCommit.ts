import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuses a low seat whose commit time differs from its seat contact.
 */
export function admitCommit(contact: number, commit: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (Math.abs(contact - commit) > 1e-9)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "commit",
      value: commit,
      reason: "a low seat commits when the seat takes the body",
      fix: "place commit at seatContact",
    });
  return { success: true, value: commit };
}
