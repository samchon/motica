import type {
  IAutoMovieBodyMeasure,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhasesScaled,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitPhaseDuration } from "./admitPhaseDuration";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Resolve a body's scaled phase length before laying out the clock.
 *
 * At equal Froude numbers, speed scales with the square root of length.
 * A geometrically similar displacement therefore takes time proportional to
 * that same square root. See Alexander (1984), doi:10.1177/027836498400300205.
 */
export function readScaledPhaseLength(
  context: IAutoMovieMotionHumanActionContext,
  axis: string,
  length: IAutoMovieMotionHumanPhasesScaled,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (length.reference <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${axis}.reference`,
      value: length.reference,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "m",
        open: "minimum",
      },
      reason: `a reference ${length.by} of ${length.reference} m scales no length`,
      fix: "give the reference body's measure in positive metres",
    });
  const duration: ReturnType<typeof admitPhaseDuration> = admitPhaseDuration(
    `${axis}.duration`,
    length.duration,
  );
  if (!duration.success || duration.value === 0) return duration;
  const measure: IAutoMovieBodyMeasure = context.body.measure;
  const size: number =
    length.by === "legLength"
      ? measure.thigh + measure.shank
      : measure[length.by];
  return { ...duration, value: duration.value * Math.sqrt(size / length.reference) };
}
