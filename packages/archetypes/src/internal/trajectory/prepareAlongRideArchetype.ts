import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { alongRideArchetype } from "./alongRideArchetype";
import { planArchetypeTrajectoryLegs } from "./planArchetypeTrajectoryLegs";

/** Admits the route before constructing its support and contact readers. */
export function prepareAlongRideArchetype<Id extends string, D extends string>(
  model: AutoMovieArchetype<Id, D>,
  trajectory: AutoMovieArchetypeTrajectory.ITrajectory | AutoMovieArchetypeTrajectory.IPlan,
  pose: Parameters<typeof alongRideArchetype<Id, D>>[2],
  instants: readonly AutoMovieArchetypeRide.IAlongInstant[],
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> {
  const result: AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.IPlan> =
    trajectory.kind === "plan"
      ? { success: true, value: trajectory }
      : planArchetypeTrajectoryLegs(model.archetype, trajectory);
  return result.success
    ? { success: true, value: alongRideArchetype(model, result.value, pose, instants) }
    : result;
}
