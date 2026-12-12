import type { IAutoMovieArchetypeError, IAutoMovieMotionTrajectory } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Admit a trajectory for a support whose steering turns no faster than a bound,
 * such as a car's steering wheel under a driver's hands: the curvature may not
 * jump, and on a clothoid it may turn no faster in time than the bound at the
 * fastest speed the stretch is taken.
 */
export function admitSteeringTrajectoryArchetype(
  archetype: string,
  planned: IAutoMovieMotionTrajectory.IPlan,
  bound: number,
  reason: string,
): AutoMovieArchetype.IAdmission<null> {
  const errors: IAutoMovieArchetypeError[] = [];
  for (const step of planned.steps)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis: step.field,
      value: { before: step.before, after: step.after },
      feasible: null,
      reason: `the curvature jumps from ${step.before} to ${step.after} 1/m at ${step.time} s, which ${reason}`,
      fix: "give the trajectory a transition, or join the legs with a clothoid",
    }));
  for (const easement of planned.easements) {
    const rate: number = Math.abs(easement.curvatureRate) * easement.fastest;
    if (rate <= bound) continue;
    // The curvature change is fixed by the legs, so the stretch must lengthen in proportion to the rate; an inserted easement is half its transition.
    const share: number = easement.field === "trajectory.transition" ? 2 : 1;
    const least: number = (share * easement.span * rate) / bound;
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype,
      axis: easement.field,
      value: share * easement.span,
      feasible: { kind: "range", minimum: least, maximum: null, unit: "m" },
      reason: `a ${easement.span} m clothoid at ${easement.fastest} m/s turns the curvature at ${rate} 1/(m s), which ${reason}`,
      fix: "lengthen the clothoid or the transition, or slow down there",
    }));
  }
  return errors.length === 0
    ? { success: true, value: null }
    : refusedArchetypeConstruction(errors);
}
