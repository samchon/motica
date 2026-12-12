import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
} from "@automovie/interface";

import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { placeHumanActionResult } from "./placeHumanActionResult";
import { prepareHumanPlan } from "./prepareHumanPlan";
import { prepareSportPhase } from "./prepareSportPhase";

/** Lower the admitted sport plan and preserve earlier findings if placement fails. */
export function prepareSportPlan(
  context: IAutoMovieMotionHumanActionContext,
  plan: IAutoMovieMotionHumanActionPlan,
  family: string,
  source: IAutoMovieResult<unknown, IAutoMovieMotionError>,
): ReturnType<typeof prepareSportPhase> {
  const read: ReturnType<typeof placeHumanActionResult> =
    placeHumanActionResult({ ...source, value: plan }, context);
  if (read.value === null) return noHumanMotionValue(read);
  const motion: typeof read.value = read.value;
  return prepareSportPhase(context, {
    ...read,
    value: prepareHumanPlan(motion),
  }, motion.end, family, motion.decisive);
}
