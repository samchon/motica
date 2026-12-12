import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { planHumanAction } from "./planHumanAction";
import { prepareHumanPlan } from "./prepareHumanPlan";
import { prepareSportPhase } from "./prepareSportPhase";

/** Lower the admitted sport plan and preserve earlier findings if placement fails. */
export function prepareSportPlan(
  context: IAutoMovieMotionHumanActionContext,
  plan: IAutoMovieMotionHumanActionPlan,
  family: string,
  source: IAutoMovieResult<unknown, IAutoMovieMotionError>,
): ReturnType<typeof prepareSportPhase> {
  const read: ReturnType<typeof readHumanValidation<ReturnType<typeof planHumanAction>>> =
    readHumanValidation(context, (): ReturnType<typeof planHumanAction> => planHumanAction(plan, context));
  if (!read.success)
    return withContactWarnings({
      ...read,
      errors: source.success ? read.errors : [...source.errors, ...read.errors],
    }, source);
  const motion: typeof read.value = read.value;
  return prepareSportPhase(context, {
    ...source,
    value: prepareHumanPlan(motion),
  }, motion.end, family, motion.decisive);
}
