import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCrossingVault,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieMotionHumanCrossing } from "../../authoring/AutoMovieMotionHumanCrossing";
import type { IHumanPlan } from "../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { planNamedCrossing } from "./planNamedCrossing";

/** Lower the named step vault's fitted plan to an authoring base. */
export function prepareCrossingVault(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCrossingVault>,
): IAutoMovieResult<
  AutoMovieMotionHumanCrossing.IPreparedVault,
  IAutoMovieMotionError,
  AutoMovieMotionHumanCrossing.IPreparedVault | null
> {
  const planned: ReturnType<typeof planNamedCrossing> = planNamedCrossing(context);
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(planned, context);
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  const motion: IHumanPlan = placed.value!;
  return { ...placed, value: { end: motion.end, base: prepareHumanPlan(motion) } };
}
