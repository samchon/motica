import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { admitArchetypeTrajectoryLegs } from "./admitArchetypeTrajectoryLegs";

/*
 * A timed trajectory planned by the engine's `AutoMovieEngineMotionTrajectoryPlanner`, its
 * failure turned into the archetype's refusal.
 *
 * `AutoMovieArchetypeTrajectory.timed` is its one caller.
 */
/**
 * A timed trajectory made ready to sample, as `AutoMovieArchetypeTrajectory.timed`
 * documents it.
 *
 * @param archetype The name a refusal carries.
 * @param samples The samples.
 * @returns The plan.
 */
export function planArchetypeTrajectoryTimed(
  archetype: string,
  samples: readonly AutoMovieArchetypeTrajectory.ISample[],
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.IPlan> {
  const result = admitArchetypeTrajectoryLegs(
    archetype,
    AutoMovieEngineMotionTrajectoryPlanner.timed(samples),
  );
  return result.success
    ? { success: true, value: { ...result.value, trajectory: { kind: "timed", samples } } }
    : result;
}
