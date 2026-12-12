import type { IAutoMovieArchetypeError, IAutoMovieIntegrateMotionTrajectory, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { IArchetypeTowingFront } from "./IArchetypeTowingFront";

/**
 * Refuse a front axle whose required steering exceeds its lock.
 */
export function checkSteeringArchetypeTowing<Id extends string, D extends string>(
  trailer: AutoMovieArchetype<Id, D>,
  front: IArchetypeTowingFront<Id> | null,
  heading: Pick<IAutoMovieIntegrateMotionTrajectory.ITrajectory, "times" | "at">,
): IAutoMovieResult<null, IAutoMovieArchetypeError, number | null> {
  // A front axle turned past its lock at any knot refuses the trajectory, naming the most it needed.
  if (front !== null) {
    const contact: ReturnType<typeof trailer.affordanceResult> = trailer.affordanceResult(front.turn);
    if (!contact.success) return contact;
    const lock: number = contact.value.travel ?? 0;
    let most: number = 0;
    let time: number = 0;
    let preceding: number | null = null;
    let exceeded: boolean = false;
    for (const t of heading.times) {
      const x: readonly number[] = heading.at(t).x;
      const angle: number = Math.abs((x[0]! - x[1]!) / AutoMovieArchetypeUnits.DEGREE);
      if (angle > lock) exceeded = true;
      if (!exceeded) preceding = t;
      if (angle > most) {
        most = angle;
        time = t;
      }
    }
    if (most > lock)
      return { ...refusedArchetypeConstruction([createArchetypeError({
        kind: "parameter",
        archetype: trailer.archetype,
        axis: "front",
        value: most,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: lock,
          unit: "degrees",
        },
        reason: `the leader's path turns the front axle ${most} degrees, past its ${lock} degree lock`,
        fix: "lead the trailer on wider turns",
        location: { filmTime: time },
      })]), value: preceding, warnings: contact.warnings };
    return { ...contact, value: null };
  }
  return { success: true, value: null };
}
