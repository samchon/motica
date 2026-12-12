import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { admitArchetypeTrajectoryLegs } from "./admitArchetypeTrajectoryLegs";

/*
 * A trajectory of legs planned by the engine's `AutoMovieEngineMotionTrajectoryPlanner`, its
 * failure turned into the archetype's refusal with the same axis, value,
 * feasible range, reason and fix.
 *
 * `AutoMovieArchetypeTrajectory.plan` reads the plan.
 */
/**
 * A trajectory of legs made ready to sample, as `AutoMovieArchetypeTrajectory.plan`
 * documents it.
 *
 * @param archetype The name a refusal carries.
 * @param trajectory The trajectory.
 * @returns The plan.
 */
export function planArchetypeTrajectoryLegs(
  archetype: string,
  trajectory: AutoMovieArchetypeTrajectory.ITrajectory,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.IPlan> {
  const result = admitArchetypeTrajectoryLegs(
    archetype,
    AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory),
  );
  return result.success
    ? { success: true, value: { ...result.value, trajectory } }
    : result;
}
