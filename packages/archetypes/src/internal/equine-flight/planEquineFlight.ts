import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { EQUINE_JUMP_ROUNDS } from "./EQUINE_JUMP_ROUNDS";
import { EQUINE_JUMP_SETTLE } from "./EQUINE_JUMP_SETTLE";
import type { IEquineJumpFlight } from "./IEquineJumpFlight";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import type { IEquineJumpTrial } from "./IEquineJumpTrial";
import type { PrepareEquineJumpTrial } from "./PrepareEquineJumpTrial";
import { planEquineJump } from "./planEquineJump";
import { shortfallEquineObstacle } from "./shortfallEquineObstacle";

/**
 * Plan a jump's flight and confirm it on the flown body: the closed-form plan
 * (`EquineJump.plan`), then rounds that measure every displayed part over the
 * obstacles (`EquineObstacle.shortfall`), lengthening the held flight by a
 * shortfall's request and shortening it by half a surplus until the tightest
 * part clears within `EquineJump.SETTLE`, at most `EquineJump.ROUNDS` times.
 * @param archetype The source archetype name.
 * @param request The admitted jump.
 * @param plan The trajectory plan.
 * @param trial Assemble the ride with moved landings and, once known, the
 * flight, skipping the footing check.
 * @returns A clearing flight or the authored approach or clearance finding.
 */
export function planEquineFlight(
  archetype: string,
  request: IEquineJumpRequest,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  trial: PrepareEquineJumpTrial,
): AutoMovieArchetype.IAdmission<IEquineJumpFlight> {
  const proposed: AutoMovieArchetype.IAdmission<IEquineJumpFlight> = planEquineJump(
    archetype,
    request,
    plan,
    trial,
  );
  if (!proposed.success) return proposed;
  const warnings: IAutoMovieArchetypeError[] = [...(proposed.warnings ?? [])];
  let flight: IEquineJumpFlight = proposed.value;
  for (let round: number = 0; ; round++) {
    const flown: AutoMovieArchetype.IAdmission<IEquineJumpTrial> = trial(flight.moved, flight);
    warnings.push(...(flown.warnings ?? []));
    if (!flown.success) return { ...flown, warnings };
    const { strides, sample }: IEquineJumpTrial = flown.value;
    const extra: number = shortfallEquineObstacle(
      plan,
      request.start,
      request.obstacles,
      request.clearance,
      strides.secondsAt(flight.takeoff),
      strides.secondsAt(flight.landing),
      sample,
    );
    if (extra <= 0 && extra > -EQUINE_JUMP_SETTLE) break;
    if (round === EQUINE_JUMP_ROUNDS) {
      if (extra <= 0) break;
      const refusal: ReturnType<typeof refuseArchetypeOperation> = refuseArchetypeOperation({
        kind: "parameter",
        archetype,
        axis: `legs[${request.index}].equineFootwork`,
        value: extra,
        reason: `The jump's flight still misses its clearance by ${extra} s after ${round} rounds`,
        fix: "Lower the obstacle or leave more room for the takeoff and landing.",
      });
      return { ...refusal, warnings };
    }

    // A shortfall extends the hold by its whole request; a surplus shortens it by half, so the flight approaches the least clearing one from the clear side.
    const duration: number =
      flight.hold.duration + (extra > 0 ? extra : extra / 2);
    if (duration <= 0) break;
    flight = { ...flight, hold: { ...flight.hold, duration } };
  }
  return { success: true, value: flight, ...(warnings.length === 0 ? {} : { warnings }) };
}
