import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IOrder } from "./IOrder";
import type { IWindow } from "./IWindow";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a window whose instants fall out of order.
 */
export function ordered(at: IWindow, filmTime?: number): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  // Each pair of instants with the axis it is refused on, its value there,
  // and whether the later may equal the earlier.
  const pairs: readonly IOrder[] = [
    {
      axis: "reach",
      value: at.reach,
      before: { name: "reach", t: at.reach },
      after: { name: "from", t: at.start },
      equal: true,
    },
    {
      axis: "to",
      value: at.end,
      before: { name: "from", t: at.start },
      after: { name: "to", t: at.end },
      equal: false,
    },
    {
      axis: "back",
      value: at.back,
      before: { name: "to", t: at.end },
      after: { name: "back", t: at.back },
      equal: true,
    },
  ];
  for (const { axis, value, before, after, equal } of pairs)
    if (equal ? after.t < before.t : after.t <= before.t)
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value,
        feasible: {
          kind: "range",
          minimum: axis === "reach" ? null : before.t,
          maximum: axis === "reach" ? at.start : null,
          unit: "s",
        },
        reason: `the ${after.name} instant at ${after.t} s falls before the ${before.name} instant at ${before.t} s`,
        fix: "name the window's instants in the order reach, from, to, back",
      }, filmTime);
  return { success: true, value: undefined };
}
