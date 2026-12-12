import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPartRefusal } from "./IHumanPartRefusal";


/**
 * Refuse two limits that overlap in time and leave a joint's axis no range.
 */
export function admitHumanLimits(
  parts: readonly IAutoMovieMotionHumanPreparedPart[],
): IHumanPartRefusal | undefined {
  const admitted: IAutoMovieMotionHumanAuthoring.ILimit[] = [];
  for (const [part, source] of parts.entries())
    for (const limit of source.limits) {
      for (const other of admitted) {
        if (other.start >= limit.end || limit.start >= other.end) continue;
        for (const bone of Object.keys(limit.joints) as AutoMovieHumanoidBone[])
          for (const axis of ["flexion", "abduction", "twist"] as const) {
            const mine: IAutoMovieMotionHumanLimits.IRange = limit.joints[bone]![axis];
            const theirs: IAutoMovieMotionHumanLimits.IRange = other.joints[bone]?.[axis] ?? mine;
            if (Math.max(mine.minimum, theirs.minimum) > Math.min(mine.maximum, theirs.maximum))
              return { part, finding: toHumanMotionError({
                kind: "parameter",
                axis: `limits[${admitted.length}].joints.${bone}.${axis}`,
                value: mine,
                feasible: { kind: "range", minimum: theirs.minimum, maximum: theirs.maximum, unit: "degrees" },
                reason: `two limits over one second leave ${bone}'s ${axis} no range`,
                fix: "narrow the joint to ranges that overlap, or at times that do not",
              }) };
          }
      }
      admitted.push(limit);
    }
  return undefined;
}
