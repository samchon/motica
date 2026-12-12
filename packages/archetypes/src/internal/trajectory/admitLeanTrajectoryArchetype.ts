import { AutoMovieEngineGravity } from "@automovie/engine";
import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { planArchetypeTrajectoryLegs } from "./planArchetypeTrajectoryLegs";

/**
 * Admit a trajectory for a single-track vehicle that cannot lean beyond a
 * limit.
 */
export function admitLeanTrajectoryArchetype(
  archetype: string,
  trajectory: AutoMovieArchetypeTrajectory.ITrajectory | AutoMovieArchetypeTrajectory.IPlan,
  limit: number,
): AutoMovieArchetype.IAdmission<null> {
  const result: AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.IPlan> =
    trajectory.kind === "plan"
      ? { success: true, value: trajectory }
      : planArchetypeTrajectoryLegs(archetype, trajectory);
  if (!result.success) return result;
  const planned: AutoMovieArchetypeTrajectory.IPlan = result.value;
  const tangent: number = Math.tan(limit * AutoMovieArchetypeUnits.DEGREE);
  const errors: IAutoMovieArchetypeError[] = [];
  for (const bend of planned.bends) {
    const least: number =
      (bend.speed * bend.speed) / (AutoMovieEngineGravity.STANDARD * tangent);
    if (bend.radius >= least) continue;

    // At the cruising speed the turn is what an author widens; at a mark or a timed sample, the speed is what they lower.
    if (bend.speedField === "trajectory.cruise") {
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype,
        axis: bend.radiusField,
        value: bend.radius,
        feasible: { kind: "range", minimum: least, maximum: null, unit: "m" },
        reason: `a ${bend.radius} m turn at ${bend.speed} m/s leans the ${archetype} past ${limit} degrees`,
        fix: "widen the turn or lower the cruising speed",
      }));
      continue;
    }
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis: bend.speedField,
      value: bend.speed,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: Math.sqrt(
          AutoMovieEngineGravity.STANDARD * tangent * bend.radius,
        ),
        unit: "m/s",
      },
      reason: `a ${bend.radius} m bend at ${bend.speed} m/s at ${bend.time} s leans the ${archetype} past ${limit} degrees`,
      fix: "lower the speed there or widen the bend",
    }));
  }
  return errors.length === 0
    ? { success: true, value: null }
    : refusedArchetypeConstruction(errors);
}
