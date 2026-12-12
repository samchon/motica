import type {
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { partName } from "../action-preparation/partName";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanPartRefusal } from "./IHumanPartRefusal";

/**
 * Refuse a weapon that rides a modifier the act lacks, then two weapons that
 * each carry a strike record.
 */
export function admitHumanWeaponModifiers(
  parts: readonly IAutoMovieMotionHumanPreparedPart[],
  names: readonly string[],
): IHumanPartRefusal | undefined {
  let count = 0;
  let strikes = 0;
  let conflict: number | undefined;
  for (const [i, part] of parts.entries())
    for (const [j, weapon] of part.weapons.entries()) {
      const missing = (weapon.rides ?? []).find((name) => !names.includes(name));
      if (missing !== undefined)
        return { part: i, finding: toHumanMotionError({
          kind: "parameter",
          axis: `${partName(i)}.weapons[${j}].rides`,
          value: missing,
          feasible: { kind: "alternatives", values: [...names] },
          reason: `the act has no modifier named "${missing}" for the weapon to ride`,
          fix: "name a modifier of the act that rides the weapon",
        }) };
      count += 1;
      if (weapon.record !== undefined && ++strikes === 2) conflict = i;
    }
  if (conflict === undefined) return undefined;
  return { part: conflict, finding: toHumanMotionError({
    kind: "affordance",
    axis: "weapons",
    value: count,
    reason: "two weapons of the act each carry a strike record",
    fix: "record the strike on one weapon of the act",
  }) };
}
