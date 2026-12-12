import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Require the seat and both planted feet to bear on stationary supports.
 */
export function baseRequireStationarySeatAndFeet(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IStationarySeatAndFeet,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const stationary: Map<string, boolean> = new Map();
  const end: number = context.offset + props.duration;
  for (const part of ["seat", "leftFoot", "rightFoot"] as const) {
    const contact: IAutoMovieMotionHumanEntryState.ISupport | null =
      AutoMovieMotionHumanEntry.support(context, part);
    const support: IAutoMovieMotionHumanEntryState.ISupport["support"] | undefined =
      contact?.kind === (part === "seat" ? "seat" : "plant")
        ? contact.support
        : undefined;
    if (support?.kind === "ground") continue;
    if (support?.kind === "prop") {
      let fixed: boolean | undefined = stationary.get(support.subject);
      if (fixed === undefined) {
        const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, support.subject);
        if (!bound.success) return bound;
        const reader: IAutoMovieMotionHumanPropReader = bound.value;
        fixed = reader.restsThrough?.(end) ?? false;
        stationary.set(support.subject, fixed);
      }
      if (fixed) continue;
    }
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: part,
      reason: props.reason,
      fix: props.fix,
    });
  }
  return { success: true, value: props.duration };
}
