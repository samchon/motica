import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionProp,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../../entity/AutoMovieMotionProp";
import type { IFractureCapture } from "./IFractureCapture";
import { refusePropMotion } from "./refusePropMotion";

/** Read the staged pieces at their replacement and release cue. */
export function prepareFractureCapture(
  { source, end }: Pick<AutoMovieMotionProp.IFractureFall, "source" | "end">,
):
  | IAutoMovieResult.ISuccess<IFractureCapture, IAutoMovieMotionProp.IError<"span" | "source">>
  | IAutoMovieResult.IFailure<null, IAutoMovieMotionProp.IError<"span" | "source">> {
  const instant: Readonly<IAutoMovieMotionEntityPlan.IInstant> = source.instant;
  const { time }: Readonly<IAutoMovieMotionEntityPlan.IInstant> = instant;
  if (time >= end)
    return refusePropMotion("", "fractureCapture", null, "span", {
      axis: "end",
      value: end,
      feasible: null,
      fix: "End the fall after the fracture cue.",
    }, { filmTime: time });
  const placed: AutoMovieMotionProp.IFracturePlacement | null = source.at(time);
  if (placed === null || placed.shards.length === 0)
    return refusePropMotion("", "fractureCapture", null, "source", {
      axis: "source.instant",
      value: time,
      feasible: null,
      fix: "Provide a fracture with pieces placed at its cue.",
    }, { filmTime: time });
  return {
    success: true,
    value: { ...placed, instant: { ...instant }, scope: { start: time, end } },
  };
}
