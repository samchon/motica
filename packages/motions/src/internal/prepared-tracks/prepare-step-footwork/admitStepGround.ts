import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../../authoring/AutoMovieMotionHumanEntry";
import { SIDES as PREPARE_STEP_FOOTWORK_SIDES } from "../../reference-frames/SIDES";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Admit a standing entry whose feet have stationary ground supports. */
export function admitStepGround(
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const base: ReturnType<typeof AutoMovieMotionHumanEntry.base> = AutoMovieMotionHumanEntry.base(context, ["standing"]);
  if (!base.success) return base;
  const feet: ReturnType<typeof AutoMovieMotionHumanEntry.planted> = AutoMovieMotionHumanEntry.planted(context);
  if (!feet.success) return feet;
  for (const side of PREPARE_STEP_FOOTWORK_SIDES) {
    const support = AutoMovieMotionHumanEntry.support(context, `${side}Foot`);
    if (support?.support.kind === "ground") continue;
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: support?.support.kind ?? null,
      reason: `the ${side} foot needs a fixed ground plant at entry`,
      fix: "enter standing with both feet on the ground",
    }, context.offset);
  }
  return { success: true, value: undefined };
}
