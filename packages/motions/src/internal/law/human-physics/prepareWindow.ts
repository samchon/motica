import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
} from "@automovie/interface";

import { HumanPhysicsActionSecond } from "../HumanPhysicsActionSecond";
import { HumanPhysicsAdmitWindow } from "../HumanPhysicsAdmitWindow";
import { HumanPhysicsInvalid } from "../HumanPhysicsInvalid";
import type { ITiming as IHumanPhysicsTiming } from "./ITiming";
import type { Shift as HumanPhysicsShift } from "./Shift";

/**
 * Resolve the opening before asking a named clock for a closing event.
 */
export function prepareWindow(
  active: HumanPhysicsShift,
  offset: number,
  timing: IHumanPhysicsTiming,
  resolve: IAutoMovieMotionHumanActionContext.Instant | undefined,
  clockEvents?: () => readonly IAutoMovieMotionEvent[],
): IAutoMovieResult<IAutoMovieMotionHumanBalance.Window, IAutoMovieMotionError, null> {
  if (active === null || active.weight === 0) return { success: true, value: null };
  const opening = HumanPhysicsActionSecond(active.from, "from", offset, timing, resolve);
  if (!opening.success) return opening;
  const events = opening.value.kind === "events" ? clockEvents?.() : undefined;
  const openingSecond: IAutoMovieResult<number, IAutoMovieMotionError, null> = opening.value.kind === "second"
    ? { success: true, value: opening.value.value }
    : opening.value.read(events ?? timing.events);
  if (!openingSecond.success) return openingSecond;

  const closing = HumanPhysicsActionSecond(active.to, "to", offset, timing, resolve);
  if (!closing.success) return closing;
  const closingSecond: IAutoMovieResult<number, IAutoMovieMotionError, null> = closing.value.kind === "second"
    ? { success: true, value: closing.value.value }
    : closing.value.read(events ?? clockEvents?.() ?? timing.events);
  if (!closingSecond.success) return closingSecond;

  const start: number = openingSecond.value;
  const end: number = closingSecond.value;
  if (end < start) return {
    success: false,
    value: null,
    errors: [HumanPhysicsInvalid("to", end, "end at or after the opening bound")],
  };
  return {
    success: true,
    value: end < 0 || timing.end < start ? null : HumanPhysicsAdmitWindow(active, start, end),
  };
}
