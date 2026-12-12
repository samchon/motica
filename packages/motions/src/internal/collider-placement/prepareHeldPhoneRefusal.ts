import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Locate a displayed phone-to-ear contact finding on the film's clock. */
export function prepareHeldPhoneRefusal(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  subject: string,
): (
  t: number,
  reason: string,
  value: number | null,
) => readonly IAutoMovieMotionError[] {
  const fix: string = `pick up ${subject} with its screen facing the ear in the ${side} hand, or choose a grip and hand that let the case and arm clear the head`;
  return (
    t: number,
    reason: string,
    value: number | null,
  ): readonly IAutoMovieMotionError[] =>
    [toHumanMotionError({
      kind: "reach",
      performer: context.subject,
      act: "handToFace",
      axis: "region",
      value,
      reason: `${reason} at ${t.toFixed(3)} s`,
      fix,
    }, t)];
}
