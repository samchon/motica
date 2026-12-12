import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * Samples every `step` seconds from `from` and at `to`, each placed by its
 * fraction of the window. Refuses a `step` that is not positive, which would
 * never reach `to`.
 */
export function sampledManoeuvre(
  from: number,
  to: number,
  step: number,
  at: (u: number) => IAutoMovieVector3,
  archetype: string = "manoeuvre",
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.ISample[]> {
  if (step <= 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: "step",
      value: step,
      feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s" },
      reason: `a manoeuvre's sample step of ${step} seconds does not advance`,
      fix: "give a positive interval between samples",
    });
  const samples: AutoMovieArchetypeTrajectory.ISample[] = [];
  function push(seconds: number): void {
    const point: IAutoMovieVector3 = at((seconds - from) / (to - from));
    samples.push({ time: seconds, x: point.x, y: point.y, z: point.z });
  }
  for (let k: number = 0; from + k * step < to; ++k) push(from + k * step);
  push(to);
  return { success: true, value: samples };
}
