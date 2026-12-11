import type {
  IAutoMovieMotionHumanCut,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanInterruptRow,
} from "@automovie/interface";

import { HUMAN_CUT_WINDOWS } from "./HUMAN_CUT_WINDOWS";
import { readHumanCutBlendSeconds } from "./readHumanCutBlendSeconds";
import { requireHumanCutShare } from "./requireHumanCutShare";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Validate and default one declared interrupt row. */
export function prepareHumanCutRow(
  props: IAutoMovieMotionHumanCut.IRow,
): IAutoMovieResult<IAutoMovieMotionHumanInterruptRow, IAutoMovieMotionError, null> {
  const window: IAutoMovieMotionHumanInterruptRow.IWindow =
    typeof props.window === "string"
      ? HUMAN_CUT_WINDOWS[props.window]
      : props.window;
  const entry: number | string = props.entry ?? 0;
  const errors: IAutoMovieMotionError[] = [];
  for (const issue of [
    requireHumanCutShare("window.start", window.start),
    requireHumanCutShare("window.end", window.end),
    requireHumanCutShare("entry", entry),
  ])
    if (issue !== undefined) errors.push(issue);
  if (
    typeof window.start === "number" &&
    typeof window.end === "number" &&
    window.start <= 1 && window.end >= 0 && window.end < window.start
  )
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "window.end",
      value: window.end,
      feasible: {
        kind: "range",
        minimum: window.start,
        maximum: 1,
        unit: "",
      },
      reason: `the window closes at ${window.end}, before it opens at ${window.start}`,
      fix: "close the window at or after its start",
    }));
  const duration: number | undefined =
    typeof props.blend === "string"
      ? readHumanCutBlendSeconds(props.blend)
      : props.blend;
  if (duration !== undefined && duration < 0)
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "blend",
      value: duration,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: `a blend of ${duration} s`,
      fix: "give the blend 0 or more seconds",
    }));
  if (errors.length !== 0) return { success: false, value: null, errors };
  const value: IAutoMovieMotionHumanInterruptRow = {
    window,
    kind: props.kind ?? "inertialize",
    entry,
    ...(props.keep === undefined ? {} : { keep: props.keep }),
    ...(duration === undefined ? {} : { blend: duration }),
    ...(props.marker === undefined ? {} : { marker: props.marker }),
  };
  return { success: true, value };
}
