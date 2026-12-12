import type { IAutoMovieMotionHumanActionPlan } from "@automovie/interface";
import { mapPreparedHumanPlan } from "./mapPreparedHumanPlan";

/**
 * Decorate a provisional action and the action produced after placement.
 *
 * Bind the original plan as the receiver when deferred preparation runs.
 */
export function mapHumanActionPlan(
  source: IAutoMovieMotionHumanActionPlan,
  map: (plan: IAutoMovieMotionHumanActionPlan) => IAutoMovieMotionHumanActionPlan,
): IAutoMovieMotionHumanActionPlan {
  const plan: IAutoMovieMotionHumanActionPlan = map(source);
  const { prepare }: IAutoMovieMotionHumanActionPlan = source;
  return prepare === undefined
    ? plan
    : { ...plan, prepare: (): ReturnType<typeof mapPreparedHumanPlan> =>
        mapPreparedHumanPlan(source, (placed: IAutoMovieMotionHumanActionPlan): IAutoMovieMotionHumanActionPlan =>
          mapHumanActionPlan(placed, map)) };
}
