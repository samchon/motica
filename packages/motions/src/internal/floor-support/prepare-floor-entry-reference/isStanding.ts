import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
} from "@automovie/interface";

import { BASES } from "./BASES";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Whether a floor law is entered standing, refusing a base it has no way down
 * from.
 * Parameter context: The action's context.
 * Parameter action: The law's name, for the refusal.
 * Returns: `true` standing, `false` kneeling or crouched.
 * `base` on `base` for any other base, naming it and
 * the accepted ones.
 */
export function isStanding(
  context: Pick<IAutoMovieMotionHumanActionContext, "entry" | "offset">,
  action: string,
): IAutoMovieResult<boolean, IAutoMovieMotionError, null> {
  const kind: IAutoMovieMotionHumanBase.Kind = context.entry.base.kind;
  if (kind === "standing" || kind === "kneeling" || kind === "crouched")
    return { success: true, value: kind === "standing" };
  return refuseHumanMotion({
    kind: "base",
    axis: "base",
    value: kind,
    feasible: { kind: "alternatives", values: [...BASES] },
    reason: `${action} gets down onto the floor from standing, kneeling or crouched, and the body is ${kind} where it starts`,
    fix: "end the act before it on the feet or on the hands and knees; getting up from lying, sitting or hanging is not in the vocabulary yet",
  }, context.offset, context.entry.posture.root);
}
