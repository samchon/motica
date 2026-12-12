import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import { isHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { humanReachEntityOf } from "../humanReachEntityOf";

/**
 * Whether a target lies on a prop that moves on its own
 * (`IAutoMovieMotionHumanProp.motion`). Its authored motion supplies the frame
 * before any grip or carry can supply one (`HumanPerformanceHold`) and
 * prevents a rest certificate (`HumanPerformanceRest`), so a goal's bound
 * offset stays local to the target and is carried by that motion.
 */
export function moving(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTarget,
): boolean {
  const entity: string | undefined = humanReachEntityOf(context, target);
  if (entity === undefined) return false;
  try {
    return context.prop(entity).prop.motion !== undefined;
  } catch (error: unknown) {
    if (isHumanMissing(error, "prop", entity)) return false;
    throw error;
  }
}
