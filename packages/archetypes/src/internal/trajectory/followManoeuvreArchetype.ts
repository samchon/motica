import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { sampledManoeuvre } from "./sampledManoeuvre";

/**
 * The samples of a place kept a fixed distance behind a leader along the
 * leader's own path, as a string of animals tied head to tail follows its lead.
 */
export function followManoeuvreArchetype(
  plan: AutoMovieArchetypeTrajectory.IPlan,
  gap: number,
  from: number,
  to: number,
  step: number,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
  return sampledManoeuvre(from, to, step, (u: number): IAutoMovieVector3 => {
    const distance: number = plan.at(from + (to - from) * u).distance - gap;
    return plan.at(plan.when(Math.max(0, distance))).placement.translation;
  });
}
