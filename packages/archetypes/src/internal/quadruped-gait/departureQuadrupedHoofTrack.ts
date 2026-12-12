import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";

/**
 * Admit an optional stationary departure anchor at the trajectory start.
 * @param plan The owned trajectory plan with the initial time and body placement.
 * @param requested The explicit flag for planting the initially neutral
 * hooves.
 * @param archetype Owner printed in the typed trajectory refusal.
 * @returns The initial trajectory state for holding the neutral footprints, when
 * requested. A moving start with an explicit standing request yields a finding.
 */
export function departureQuadrupedHoofTrack(
  plan: AutoMovieArchetypeTrajectory.IPlan,
  requested: true | undefined,
  archetype: string,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeTrajectory.IState | undefined> {
  if (requested === undefined) return { success: true, value: undefined };
  const initial: AutoMovieArchetypeTrajectory.IState = plan.at(plan.when(0));
  if (initial.speed === 0) return { success: true, value: initial };
  return refuseArchetypeOperation({
    kind: "parameter",
    archetype,
    axis: "startFromStanding",
    value: requested,
    feasible: null,
    reason:
      "standing departure requires a zero-speed start and the explicit true flag",
    fix: "Specify startSpeed 0 with acceleration or omit startFromStanding.",
  });
}
