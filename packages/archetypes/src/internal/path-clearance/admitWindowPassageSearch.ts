import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Refuse a window that does not run forward or a step that is not positive.
 */
export function admitWindowPassageSearch(
  archetype: string,
  from: number,
  to: number,
  step: number,
  includeSingleInstant: boolean = false,
): AutoMovieArchetype.IAdmission<null> {
  const errors: IAutoMovieArchetypeError[] = [];
  if (to < from || (to === from && !includeSingleInstant))
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis: "to",
      value: to,
      feasible: { kind: "range", minimum: from, maximum: null, unit: "s" },
      reason: `the window from ${from} s to ${to} s does not run forward`,
      fix: "give seconds with the last after the first",
    }));
  if (step <= 0)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis: "step",
      value: step,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: `a step of ${step} s does not advance`,
      fix: "give a positive step, such as one film frame",
    }));
  return errors.length === 0
    ? { success: true, value: null }
    : refusedArchetypeConstruction(errors);
}
