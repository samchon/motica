import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IPhaseTimingAnchor } from "./IPhaseTimingAnchor";
import type { IPhaseTimingAxis } from "./IPhaseTimingAxis";
import { prepareCycleSpanSeconds } from "./prepareCycleSpanSeconds";
import { readPhaseCycle } from "./readPhaseCycle";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * A phase's anchor: a cycle span's or a pinned phase's, none for a length of
 * its own.
 *
 * A cycle span measures from the film second its phase opens at. A pinned
 * phase lasts until its pin, never negative, and is refused when it opens
 * after the pin.
 *
 * @param context The action's context.
 * @param axis The phase's length and axis.
 * @returns The anchor, or none.
 */
export function preparePhaseTimingAnchor(
  context: IAutoMovieMotionHumanActionContext,
  axis: IPhaseTimingAxis,
): IAutoMovieResult<IPhaseTimingAnchor | undefined, IAutoMovieMotionError, null> {
  const length: IAutoMovieMotionHumanPhases.Length = axis.length;
  if (typeof length !== "object") return { success: true, value: undefined };
  if (length.type === "cycle") {
    const cycle: ReturnType<typeof readPhaseCycle> = readPhaseCycle(context, axis.axis, length);
    if (!cycle.success) return cycle;
    const spanned: ReturnType<typeof prepareCycleSpanSeconds> = prepareCycleSpanSeconds(
      axis.axis,
      length,
      cycle.value,
    );
    const offset: number = context.offset;
    return {
      ...cycle,
      value: {
        measure: (opening: number): ReturnType<typeof spanned> => spanned(offset + opening),
      },
    };
  }
  if (length.type === "at")
    return {
      success: true,
      value: {
      pin: length,
      measure: (opening: number): IAutoMovieResult<number, IAutoMovieMotionError, null> =>
        ({ success: true, value: Math.max(0, length.time - opening) }),
      check: (opening: number): IAutoMovieMotionError | undefined => {
        if (length.time < opening - 1e-9)
          return toHumanMotionError({
            kind: "parameter",
            axis: axis.axis,
            value: length,
            feasible: {
              kind: "range",
              minimum: opening,
              maximum: null,
              unit: "s",
            },
            reason: `the phase is pinned to end at ${length.time} s but opens at ${opening} s`,
            fix: "pin the phase to a second after it opens, or shorten the phases before it",
          }, context.offset + opening);
        return undefined;
      },
      },
    };
  return { success: true, value: undefined };
}
