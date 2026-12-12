import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IJumpTakeoffSupportRefusalNearest } from "./IJumpTakeoffSupportRefusalNearest";

/**
 * On an unsupported cut, read the nearest actual plant or pivot interval
 * from the predecessor's full ground plan. The range answers support at
 * the cut; the remaining take-off and landing checks still run on retry.
 */
export function jumpTakeoffSupportRefusal(
  { entry, subject, offset }: Pick<IAutoMovieMotionHumanActionContext, "entry" | "subject" | "offset">,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  const previous: IAutoMovieMotionHumanEntryState["from"] = entry.from;
  if (previous !== undefined) {
    const t: number = previous.share * previous.motion.end;
    let nearest: IJumpTakeoffSupportRefusalNearest | undefined;
    for (const window of previous.motion.contacts) {
      if (
        (window.part !== "leftFoot" && window.part !== "rightFoot") ||
        (window.kind !== "plant" && window.kind !== "pivot") ||
        window.support.kind !== "ground"
      )
        continue;
      const start: number = window.start * previous.motion.end;
      const end: number = window.end * previous.motion.end;
      if (start >= end) continue;
      const distance: number = Math.max(start - t, t - end, 0);
      if (
        nearest === undefined ||
        distance < nearest.distance ||
        (distance === nearest.distance && start < nearest.start)
      )
        nearest = {
          side: window.part === "leftFoot" ? "left" : "right",
          start,
          end,
          distance,
        };
    }
    if (nearest !== undefined)
      return refuseHumanMotion({
        kind: "base",
        axis: "base",
        value: t,
        feasible: {
          kind: "range",
          minimum: nearest.start,
          maximum: nearest.end,
          unit: "s",
        },
        reason: `a jump takes off from a planted foot, and neither is planted at ${t.toFixed(3)} s of ${previous.name}. Its nearest declared ground support is the ${nearest.side} foot`,
        fix: `move the ${previous.name} cut into that support interval and re-evaluate the jump`,
        performer: subject,
      }, offset);
  }
  return refuseHumanMotion({
    kind: "base",
    axis: "base",
    value: null,
    reason: "a jump takes off from a planted foot, and neither is planted",
    fix: "enter the jump from an action that leaves a foot planted, such as stand or walk",
    performer: subject,
  }, offset);
}
