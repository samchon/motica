import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IObjectRows } from "./IObjectRows";
import type { ISelectorPlan } from "./ISelectorPlan";
import { prepareObjectRows } from "./prepareObjectRows";

/** Bind one selector over a projection of only its own channels. */
export function bindSelectorPlan(
  plan: ISelectorPlan,
): (t: number) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieGeometryError, null> {
  if (plan.objects === undefined) {
    const fixed = plan.bind([]);
    return (t) => fixed(t, () => []);
  }
  const rows: IObjectRows = prepareObjectRows(plan.objects, [plan.keys]);
  const sample = plan.bind(rows.slots[0]!);
  return (t) => sample(t, rows.read);
}
