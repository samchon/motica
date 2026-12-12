import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { positiveQuadrupedLocomotion } from "./positiveQuadrupedLocomotion";
import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";

/**
 * Admit ordered gait ranges and copy the existing owner's closed change-rule
 * vocabulary.
 */
export function transitionQuadrupedGait(
  rule: IAutoMovieGaitTable.IChange | undefined,
  previous: AutoMovieArchetypeQuadrupedGait.IGait | undefined,
  rows: readonly IAutoMovieGaitTable.IRow[],
  axis: string,
): AutoMovieArchetype.IAdmission<IAutoMovieGaitTable.IChange | undefined> {
  if (previous === undefined) {
    if (rule !== undefined)
      return refuseQuadrupedLocomotion(
        `${axis}.change`,
        rule,
        "omit a change rule on the slowest gait",
      );
    return { success: true, value: undefined };
  }

  // Measured gait ranges may nest; order concerns their starting speeds,
  // while the declared transition rule owns their common speed domain.
  if (rows[0]!.speed <= previous.rows[0]!.speed)
    return refuseQuadrupedLocomotion(
      `${axis}.rows`,
      rows,
      "increase the minimum gait speed in gait order",
    );
  if (rule === undefined)
    return refuseQuadrupedLocomotion(`${axis}.change`, rule, "declare the faster gait's change rule");
  if (rule.type === "speed") {
    return positiveQuadrupedLocomotion(rule.speed, `${axis}.change.speed`) ??
      { success: true, value: { type: "speed", speed: rule.speed } };
  }
  if (rule.type === "froude") {
    return positiveQuadrupedLocomotion(rule.froude, `${axis}.change.froude`) ??
      { success: true, value: { type: "froude", froude: rule.froude } };
  }
  if (rule.type === "mass") {
    return positiveQuadrupedLocomotion(rule.speed, `${axis}.change.speed`) ??
      positiveQuadrupedLocomotion(rule.mass, `${axis}.change.mass`) ??
      { success: true, value: { type: "mass", speed: rule.speed, mass: rule.mass, exponent: rule.exponent } };
  }
  if (rows[0]!.speed > previous.rows[previous.rows.length - 1]!.speed)
    return refuseQuadrupedLocomotion(
      `${axis}.change`,
      rule,
      "supply intersecting speed ranges for an overlap transition",
    );
  return { success: true, value: { type: "overlap" } };
}
