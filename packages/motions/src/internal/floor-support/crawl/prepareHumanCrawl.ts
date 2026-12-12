import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrawl,
} from "@automovie/interface";

import { prepareHumanPlan } from "../../action-preparation/prepareHumanPlan";
import { motionHumanCrawl } from "./motionHumanCrawl";
import { prepareInchwormCrawl } from "./prepareInchwormCrawl";
import { noHumanMotionValue } from "../../human-refusal-diagnostics/noHumanMotionValue";

/** Prepare an inchworm or diagonal crawl on the selected gait's own clock. */
export function prepareHumanCrawl(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCrawl.IParams,
): ReturnType<typeof prepareInchwormCrawl> {
  const occurrence = { ...context, params: props };
  if (props.kind === "inchworm") return prepareInchwormCrawl(occurrence);
  const planned = motionHumanCrawl(occurrence);
  if (planned.value === null) return noHumanMotionValue(planned);
  const plan: typeof planned.value = planned.value;
  return { ...planned, value: { ...prepareHumanPlan(plan), end: plan.end } };
}
