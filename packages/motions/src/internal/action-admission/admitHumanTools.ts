import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPartRefusal } from "./IHumanPartRefusal";


/**
 * Refuse two parts that record different tools, since an act wields one.
 */
export function admitHumanTools(
  parts: readonly IAutoMovieMotionHumanPreparedPart[],
): IHumanPartRefusal | undefined {
  let first: IAutoMovieMotionHumanPreparedPart["wields"];
  for (const [i, { wields }] of parts.entries()) {
    if (wields === undefined) continue;
    if (first === undefined) first = wields;
    else if (JSON.stringify(wields) !== JSON.stringify(first))
      return { part: i, finding: toHumanMotionError({
        kind: "parameter",
        axis: i === 0 ? "base.wields" : `parts[${i - 1}].wields`,
        value: wields,
        feasible: { kind: "alternatives", values: [first.prop] },
        reason: `two parts of the motion wield ${first.prop} and ${wields.prop}`,
        fix: "wield one tool in a motion",
      }) };
  }
  return undefined;
}
