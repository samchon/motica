import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

import { partName } from "../action-preparation/partName";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPartRefusal } from "./IHumanPartRefusal";

/**
 * Refuse a modifier named as an earlier one of the motion.
 * Parameter parts: The base and the parts, in order.
 * Returns: The admitted modifier names, in order.
 */
export function admitHumanModifiers(
  parts: readonly IAutoMovieMotionHumanPreparedPart[],
): string[] | IHumanPartRefusal {
  const names: string[] = [];
  for (const [i, part] of parts.entries())
    for (const [j, name] of (part.modifiers ?? []).entries()) {
        if (names.includes(name))
          return { part: i, finding: toHumanMotionError({
            kind: "parameter",
            axis: `${partName(i)}.modifiers[${j}].name`,
            value: name,
            reason: `an earlier modifier of the act is named "${name}" too`,
            fix: "give each modifier of the act its own name",
          }) };
      names.push(name);
    }
  return names;
}
