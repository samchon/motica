import type { IAutoMovieGaitTable } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLocomotion } from "../../animals/AutoMovieArchetypeQuadrupedLocomotion";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { positiveQuadrupedLocomotion } from "./positiveQuadrupedLocomotion";
import { refuseQuadrupedLocomotion } from "./refuseQuadrupedLocomotion";

/** Convert authored seconds to gait rows, retaining the construction pose. */
export function authoredQuadrupedLocomotion(
  clocks: readonly AutoMovieArchetypeQuadrupedLocomotion.IClock[],
  phases: AutoMovieArchetypeQuadrupedGait.IGait["phases"],
  pose: AutoMovieArchetypeQuadrupedGait.IGait,
  gait: AutoMovieArchetypeQuadrupedGait.Gait,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.IGait> {
  if (clocks.length === 0)
    return refuseQuadrupedLocomotion(`${gait}.rows`, clocks, "supply at least one authored clock");
  const rows: IAutoMovieGaitTable.IRow[] = [];
  for (const [index, clock] of clocks.entries()) {
    const axis: string = `${gait}.rows[${index}]`;
    const invalid: ReturnType<typeof positiveQuadrupedLocomotion> = positiveQuadrupedLocomotion(clock.hindStance, `${axis}.hindStance`);
    if (invalid !== null) return invalid;
    rows.push({
      speed: clock.speed,
      stride: clock.stride,
      deviation: 0,
      stance: clock.foreStance,
      hindStance: clock.hindStance,
    });
  }
  return {
    success: true,
    value: { ...pose, rows, phases, change: { type: "speed", speed: rows[0]!.speed } },
  };
}
