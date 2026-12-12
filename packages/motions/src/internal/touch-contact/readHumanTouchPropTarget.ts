import type {
  IAutoMovieMotionError,
  IAutoMovieMotionTarget,
  IAutoMovieMotionTargetProp,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** An along site requires a prop contact, before the share is read. */
export function readHumanTouchPropTarget(
  target: IAutoMovieMotionTarget,
  filmTime: number,
): IAutoMovieResult<IAutoMovieMotionTargetProp, IAutoMovieMotionError, null> {
  if (target.kind === "prop") return { success: true, value: target };
  return refuseHumanMotion({
    kind: "affordance",
    axis: "site",
    value: target.kind,
    feasible: { kind: "alternatives", values: ["prop"] },
    reason: "a site along a contact is stated on a prop's contact",
    fix: "aim the touch at a prop's contact, or state the site as an offset",
  }, filmTime);
}
