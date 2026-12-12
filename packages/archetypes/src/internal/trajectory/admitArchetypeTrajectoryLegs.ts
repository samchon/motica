import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Read the engine's plan or carry its findings to the archetype preparation.
 *
 * @param archetype The name a refusal carries.
 * @param result The engine's result.
 * @returns The plan.
 */
export function admitArchetypeTrajectoryLegs(
  archetype: string,
  result: IAutoMovieMotionTrajectory.IResult,
): AutoMovieArchetype.IAdmission<IAutoMovieMotionTrajectory.IPlan> {
  if (result.success) return { success: true, value: result.value };
  const errors = result.errors.map((error) => createArchetypeError({
    kind: "parameter",
    archetype,
    axis: error.path.slice("$input.".length),
    value: error.value,
    feasible: error.feasible,
    reason: error.reason,
    fix: error.fix,
    ...(error.location === undefined ? {} : { location: error.location }),
  }));
  return refusedArchetypeConstruction(errors);
}
