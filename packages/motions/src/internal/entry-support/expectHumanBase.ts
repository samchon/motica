import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
} from "@automovie/interface";

import { ENTERED_BY } from "./expectHumanBase-operations/ENTERED_BY";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit the commanded entry against the displayed base. */
export function admitExpectedHumanBase(
  context: IAutoMovieMotionHumanActionContext,
  kind: "standing" | "seated" | "kneeling" | "lying",
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const entered: IAutoMovieMotionHumanBase.Kind = context.entry.base.kind;
  if (entered === kind) return { success: true, value: undefined };
  return refuseHumanMotion({
    kind: "base",
    axis: "base",
    value: entered,
    feasible: { kind: "alternatives", values: [kind] },
    reason: `the act needs a ${kind} base, but the body was entered ${entered}`,
    fix: `perform ${ENTERED_BY.find((entry): boolean => entry.kind === kind)!.by} before this act, or build the act on AutoMovieMotionHumanBase.entered`,
  }, context.offset, context.entry.posture.root);
}
