import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Return the occupied hand's authored alternatives and repair. */
export function readHumanOccupiedHand(
  action: string,
  side: AutoMovieHumanSide,
  prop: string,
  otherOccupied: boolean,
  since?: string,
  filmTime?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "hand",
    value: side,
    feasible: {
      kind: "alternatives",
      values: otherOccupied ? [] : [side === "left" ? "right" : "left"],
    },
    reason: `${action} needs the ${side} hand, which holds ${prop}${since === undefined ? "" : ` since ${since}`}`,
    fix: `put ${prop} down or hand it over first, or perform ${action} with the free hand`,
  }, filmTime);
}
