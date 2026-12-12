import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieResult,
} from "@automovie/interface";

import { planHumanAction } from "./planHumanAction";
import type { IHumanPlan } from "./IHumanPlan";
import { readPreparedHumanPlan } from "./readPreparedHumanPlan";

/** Apply committed contacts once, then lower the admitted plan or its preview. */
export function readHumanActionPlan(
  action: IAutoMovieMotionHumanActionPlan,
  { settled, stops }: Pick<IAutoMovieMotionHumanActionContext, "settled" | "stops">,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  if (settled === true && stops !== undefined && stops.length !== 0)
    action.stop?.(stops);
  const placed: ReturnType<typeof readPreparedHumanPlan> =
    settled === true ? readPreparedHumanPlan(action) : { success: true, value: action };
  if (placed.success) return { ...placed, value: planHumanAction(placed.value, settled) };
  return { ...placed, value: placed.value === null ? null : planHumanAction(placed.value, settled) };
}
