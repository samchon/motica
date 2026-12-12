import type {
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionInterval,
  IAutoMovieResult,
} from "@automovie/interface";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";

/** Read the placement window before laying out its trajectory and keys. */
export function readFallClock<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  window: IAutoMovieMotionHumanFlight.IFallWindow<Instant>,
  start: number,
): IAutoMovieResult<IAutoMovieMotionInterval, IAutoMovieMotionError, null> {
  const closing: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): number => window.phases.time(window.end), start);
  if (!closing.success) return closing;
  const end: number = closing.value;
  const admitted = admitHumanNumericRange("end", end, {
    kind: "range", minimum: start, maximum: null, open: "minimum", unit: "s",
  });
  return admitted.success ? { success: true, value: { start, end } } : admitted;
}
