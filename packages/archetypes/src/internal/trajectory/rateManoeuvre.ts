import { AutoMovieArchetypeManoeuvre } from "../../core/AutoMovieArchetypeManoeuvre";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";

/**
 * An arc's angular rate, radians per second, refusing a window that does not
 * run forward.
 */
export function rateManoeuvre(
  archetype: string,
  arc: AutoMovieArchetypeManoeuvre.IArc,
): AutoMovieArchetype.IAdmission<number> {
  if (arc.end <= arc.start || arc.radius <= 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "end",
      value: arc.end,
      feasible: { kind: "range", minimum: arc.start, maximum: null, unit: "s" },
      reason: `an arc of radius ${arc.radius} m from ${arc.start} s to ${arc.end} s does not run forward`,
      fix: "give a positive radius and an end after the start",
    });
  const value: number =
    (Math.abs(arc.sweep) * AutoMovieArchetypeUnits.DEGREE) / (arc.end - arc.start);
  return { success: true, value };
}
