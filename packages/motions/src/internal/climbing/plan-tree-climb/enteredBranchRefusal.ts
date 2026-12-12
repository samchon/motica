import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse a descent whose feet do not share an actual branch of the named tree. */
export function enteredBranchRefusal(filmTime: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "route.to",
    value: "ground",
    reason: "the descent needs both entry feet on one branch of the tree",
    fix: "stage both feet on the same branch of the named tree before descending",
  }, filmTime);
}
