import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type {
  AutoMovieMotionHumanLocomotion,
} from "../../locomotion/AutoMovieMotionHumanLocomotion";
import type { HumanTravelClock } from "./HumanTravelClock";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Admit the standing entry and form the fixed rest-to-rest clock. */
export function prepareHumanTravelClock(
  context: IAutoMovieMotionHumanActionContext,
  window: AutoMovieMotionHumanLocomotion.IWindow,
): IAutoMovieResult<HumanTravelClock, IAutoMovieMotionError, null> {
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const errors: IAutoMovieMotionError[] = [];
  for (const [axis, value, open] of [
    ["seconds", window.seconds, "minimum"], ["wait", window.wait ?? 0, undefined], ["hold", window.hold ?? 0, undefined],
  ] as const) {
    const span: IAutoMovieResult<number, IAutoMovieMotionError, null> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit: "s", ...(open === undefined ? {} : { open }),
    });
    if (!span.success) errors.push(...span.errors);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  return AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "wait", length: window.wait ?? 0, fixed: true, event: false },
      { name: "move", length: window.seconds, fixed: true },
      { name: "hold", length: window.hold ?? 0, fixed: true },
    ],
  });
}
