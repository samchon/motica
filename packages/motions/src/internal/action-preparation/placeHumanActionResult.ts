import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
} from "@automovie/interface";

import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanActionPlan } from "./readHumanActionPlan";

/** Place the admitted action or its playable prefix, keeping findings in stage order. */
export function placeHumanActionResult(
  result: IAutoMovieResult<
    IAutoMovieMotionHumanActionPlan,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanActionPlan | null
  >,
  context: Parameters<typeof readHumanActionPlan>[1],
): ReturnType<typeof readHumanActionPlan> {
  if (result.value === null) return noHumanMotionValue(result);
  const placed: ReturnType<typeof readHumanActionPlan> = withContactWarnings(
    readHumanActionPlan(result.value, context), result,
  );
  if (result.success) return placed;
  return {
    ...placed,
    success: false,
    errors: placed.success ? result.errors : [...result.errors, ...placed.errors],
  };
}
