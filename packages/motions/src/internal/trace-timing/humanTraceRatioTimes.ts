import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitHumanTraceKeySeconds } from "./admitHumanTraceKeySeconds";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Place authored trace beats on the action clock. */
export function humanTraceRatioTimes(
  ratios: readonly number[],
  count: number,
  start: number,
  end: number,
  stroke: string,
  context?: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> {
  if (
    ratios.length !== count ||
    ratios[0] !== 0 ||
    ratios[ratios.length - 1] !== 1 ||
    ratios.some((ratio: number, i: number): boolean => i > 0 && ratio <= ratios[i - 1]!)
  )
    return refuseHumanMotion(
      {
        performer: context?.subject ?? "",
        kind: "parameter",
        axis: "ratios",
        value: ratios,
        reason: `${stroke} needs one increasing ratio per point, from 0 to 1`,
        fix: "give the relative beat times of every point, including both ends",
      },
      context === undefined ? undefined : context.offset + start,
    );
  return admitHumanTraceKeySeconds(
    ratios.map((ratio: number): number => start + (end - start) * ratio),
    end,
    context,
    start,
  );
}
