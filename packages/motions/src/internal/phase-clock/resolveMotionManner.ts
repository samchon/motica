import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanEffort,
  IAutoMovieMotionManner,
  IAutoMovieRandom,
  IAutoMovieResult,
} from "@automovie/interface";

import { modifiers as humanEffortModifiers } from "../human-effort/human-effort/modifiers";
import type { IMotionMannerVariationAxes } from "./IMotionMannerVariationAxes";
import { MOTION_MANNER_BOUNDS } from "./MOTION_MANNER_BOUNDS";
import { MOTION_MANNER_HOLD } from "./MOTION_MANNER_HOLD";
import { readMotionMannerOffset } from "./readMotionMannerOffset";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

/**
 * The modifiers of a manner.
 *
 * The tempo divides the effort's tempo by the pace; the hold lengthens it
 * further with bound Flow; the extent is the effort's scaled by the
 * intensity. With variation, the tempo and the extent each take a seeded
 * factor whose bound the consistency sets, or else the performer's timing
 * and path skill.
 *
 * @param manner The manner.
 * @param random The stream the variation is drawn from; indices 0 and 1 are
 *   read.
 * @param axes The performer's temporal and spatial skills, used when the
 *   manner leaves consistency unspecified.
 * @returns The modifiers.
 * The result reports a `parameter` finding when the intensity is
 *   outside (0, 1], the pace is not positive, or the consistency or the
 *   variation is outside [0, 1].
 */
export function resolveMotionManner(
  manner: IAutoMovieMotionManner,
  random: IAutoMovieRandom,
  axes: IMotionMannerVariationAxes,
): IAutoMovieResult<IAutoMovieMotionManner.IModifiers, IAutoMovieMotionError, null> {
  const intensity: number = manner.intensity ?? 1;
  const pace: number = manner.pace ?? 1;
  const consistency: number | undefined = manner.consistency;
  const variation: number = manner.variation ?? 0;
  for (const [name, value, maximum, open] of [
    ["intensity", intensity, 1, "minimum"],
    ["pace", pace, null, "minimum"],
    ["consistency", consistency, 1, undefined],
    ["variation", variation, 1, undefined],
  ] as const) {
    if (value === undefined) continue;
    const admitted: ReturnType<typeof admitHumanNumericRange> =
      admitHumanNumericRange(`manner.${name}`, value, {
        kind: "range", minimum: 0, maximum, unit: "",
        ...(open === undefined ? {} : { open }),
      });
    if (!admitted.success) return admitted;
  }
  const resolved: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanEffort.IModifiers>> =
    readHumanValidation(undefined, (): IAutoMovieMotionHumanEffort.IModifiers =>
      humanEffortModifiers(manner.effort),
    );
  if (!resolved.success) return resolved;
  const effort: IAutoMovieMotionHumanEffort.IModifiers = resolved.value;
  const tempo: number =
    (effort.tempo / pace) *
    readMotionMannerOffset(
      variation,
      MOTION_MANNER_BOUNDS.tempo,
      consistency ?? axes.timing,
      random,
      0,
    );
  const value: IAutoMovieMotionManner.IModifiers = {
    tempo,
    hold: tempo * (1 + MOTION_MANNER_HOLD * (manner.effort?.flow ?? 0)),
    extent:
      effort.extent *
      intensity *
      readMotionMannerOffset(
        variation,
        MOTION_MANNER_BOUNDS.extent,
        consistency ?? axes.path,
        random,
        1,
      ),
    curvature: effort.curvature,
    bend: effort.elbow,
    step: effort.step,
    swing: effort.swing,
  };
  return { ...resolved, value };
}
