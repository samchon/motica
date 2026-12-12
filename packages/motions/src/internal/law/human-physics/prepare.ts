import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
} from "@automovie/interface";

import type { IBalanced as IHumanPhysicsBalanced } from "./IBalanced";
import type { ILaw as IHumanPhysicsLaw } from "./ILaw";
import type { ITiming as IHumanPhysicsTiming } from "./ITiming";
import { readBalanceWindow } from "./readBalanceWindow";

/**
 * Resolve a requested window once for all evaluations of the placed plan. The
 * law's own events use its plan clock and other anchors use film seconds.
 */
export function prepare(
  params: IHumanPhysicsBalanced,
  law: IHumanPhysicsLaw,
  offset: number,
  timing: IHumanPhysicsTiming,
  resolve?: IAutoMovieMotionHumanActionContext.Instant,
  notice?: IAutoMovieMotionHumanActionContext["notice"],
): IAutoMovieMotionHumanBalance.Window {
  const fitted: ReturnType<typeof readBalanceWindow> =
    readBalanceWindow(params, law, offset, timing, resolve);
  if (notice !== undefined) {
    for (const warning of fitted.warnings ?? []) notice(warning);
    if (!fitted.success) for (const finding of fitted.errors) notice(finding);
  }
  return fitted.value;
}
