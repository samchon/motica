import type {
  IAutoMovieMotionHumanForceSustainedInput,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedHold,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import type { IHumanRetiming } from "./IHumanRetiming";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Refuse to retime data that reads time itself: a launched or caught prop under
 * a scale, since its flight falls under gravity, and a force read by a function
 * of seconds under any move, since its seconds would no longer be the motion's.
 */
export function admitHumanRetiming(
  part: IAutoMovieMotionHumanPreparedPart,
  { offset, scale }: IHumanRetiming,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  if (
    scale !== 1 &&
    (part.launches.length !== 0 ||
      part.holds.some(
        (hold: IAutoMovieMotionHumanPreparedHold): boolean =>
          hold.caught !== undefined,
      ))
  )
    errors.push(toHumanMotionError({
      kind: "rule",
      axis: "scale",
      value: scale,
      feasible: { kind: "range", minimum: 1, maximum: 1, unit: "" },
      reason: "a part that launches or catches a prop cannot be scaled in time, since its flight falls under gravity",
      fix: "prepare it at its own pace and only move it",
    }));
  if (
    (offset !== 0 || scale !== 1) &&
    part.forces.some(
      (force: IAutoMovieMotionHumanForceSustainedInput): boolean =>
        typeof force.force === "function" ||
        ("type" in force.force && force.force.type === "rule"),
    )
  )
    errors.push(toHumanMotionError({
      kind: "rule",
      axis: "offset",
      value: offset,
      feasible: { kind: "range", minimum: 0, maximum: 0, unit: "s" },
      reason: "a force read by a function of seconds cannot be retimed",
      fix: "prepare it at its place",
    }));
  return errors.length === 0
    ? { success: true, value: undefined }
    : { success: false, value: null, errors };
}
