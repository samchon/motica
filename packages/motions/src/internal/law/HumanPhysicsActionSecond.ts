import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
} from "@automovie/interface";

import { HumanPhysicsInvalid } from "./HumanPhysicsInvalid";
import type { Timing } from "./Timing";
import type { Bound as HumanPhysicsActionSecondBound } from "./human-physics-action-second/Bound";
import { instant as humanPhysicsInstant } from "./human-physics/instant";

/**
 * Resolve a bound or request its local clock's named events.
 */
export function HumanPhysicsActionSecond(
  bound: IAutoMovieMotionHumanBalance.IBound,
  field: string,
  offset: number,
  timing: Timing,
  resolve: IAutoMovieMotionHumanActionContext.Instant | undefined,
): IAutoMovieResult<HumanPhysicsActionSecondBound, IAutoMovieMotionError, null> {
  const index: number = bound.index ?? 0;
  const delay: number = bound.offset ?? 0;
  if (index < 0) return {
    success: false,
    value: null,
    errors: [HumanPhysicsInvalid(field, index, "name a nonnegative integer event occurrence")],
  };
  if (bound.of !== undefined) {
    if (resolve === undefined) return {
      success: false,
      value: null,
      errors: [HumanPhysicsInvalid(field, bound.of, "resolve that anchor in a performance")],
    };
    const resolved = resolve(humanPhysicsInstant(bound, bound.of));
    return resolved.success
      ? { ...resolved, value: { kind: "second", value: resolved.value - offset } }
      : resolved;
  }
  if (index === 0 && bound.event === "start")
    return { success: true, value: { kind: "second", value: delay } };
  if (index === 0 && bound.event === "end")
    return { success: true, value: { kind: "second", value: timing.end + delay } };
  return { success: true, value: {
    kind: "events",
    read: (events: readonly IAutoMovieMotionEvent[]): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
      let occurrence: number = 0;
      for (const event of events)
        if (event.name === bound.event && occurrence++ === index)
          return { success: true, value: event.time + delay };
      return {
        success: false,
        value: null,
        errors: [HumanPhysicsInvalid(field, bound.event, "name an event and occurrence in the action's plan")],
      };
    },
  } };
}
