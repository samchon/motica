import type { IAutoMovieArchetypeError } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IQuadrupedStridePlanPreparedStride } from "../quadruped-gait/IQuadrupedStridePlanPreparedStride";
import type { IQuadrupedStridePlanStride } from "../quadruped-gait/IQuadrupedStridePlanStride";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import type { IEquineJumpCandidate } from "./IEquineJumpCandidate";
import type { IEquineJumpFlight } from "./IEquineJumpFlight";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import type { IEquineJumpSpot } from "./IEquineJumpSpot";
import type { IEquineJumpTrial } from "./IEquineJumpTrial";
import type { PrepareEquineJumpTrial } from "./PrepareEquineJumpTrial";
import { spotEquineTakeoff } from "./spotEquineTakeoff";
import { takeoffEquineJump } from "./takeoffEquineJump";

/**
 * Plan the flight: choose the takeoff stride and the hold that clear every
 * obstacle.
 * @param archetype The source archetype name.
 * @param request The admitted jump.
 * @param plan The trajectory plan.
 * @param species The ride's species.
 * @param trial Assemble the ride with moved landings, without a hold or with
 * a flight's.
 * @returns The flight or a finding when the approach has no admissible stride.
 */
export function planEquineJump(
  archetype: string,
  request: IEquineJumpRequest,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  trial: PrepareEquineJumpTrial,
): AutoMovieArchetype.IAdmission<IEquineJumpFlight> {
  const prepared: AutoMovieArchetype.IAdmission<IEquineJumpTrial> = trial([], undefined);
  if (!prepared.success) return prepared;
  const warnings: IAutoMovieArchetypeError[] = [...(prepared.warnings ?? [])];
  const first: IEquineJumpTrial = prepared.value;
  let best: IEquineJumpSpot | undefined;
  for (
    let n: number = 1;
    n + 2 <= first.strides.total &&
    first.strides.secondsAt(n) < plan.when(request.end);
    n++
  ) {
    const stride: IQuadrupedStridePlanPreparedStride = first.strides.strideOf(
      n,
    );
    if (
      !AutoMovieArchetypeQuadrupedGait.LEADED.includes(stride.gait) ||
      [n - 1, n + 1, n + 2].some((k: number): boolean => {
        const other: IQuadrupedStridePlanStride = first.strides.strideOf(k);
        return other.gait !== stride.gait || other.lead !== stride.lead;
      })
    )
      continue;
    const candidate: IEquineJumpCandidate | undefined = takeoffEquineJump(
      first.strides,
      n,
      stride,
    );
    if (
      candidate === undefined ||
      plan.at(first.strides.secondsAt(candidate.approach)).distance <
        request.start
    )
      continue;
    const placed: AutoMovieArchetype.IAdmission<IEquineJumpSpot | undefined> = spotEquineTakeoff(
      request,
      plan,
      trial,
      candidate,
      stride.gait,
    );
    warnings.push(...(placed.warnings ?? []));
    if (!placed.success) return { ...placed, warnings };
    const spot: IEquineJumpSpot | undefined = placed.value;
    if (
      spot !== undefined &&
      (best === undefined || spot.seconds < best.seconds)
    )
      best = spot;
  }
  if (best === undefined || best.flight.hold.duration <= 0) {
    const refusal: ReturnType<typeof refuseArchetypeOperation> = refuseArchetypeOperation({
      kind: "parameter",
      archetype,
      axis: `legs[${request.index}].equineFootwork`,
      value: request.obstacles,
      feasible: null,
      reason:
        "no canter stride on the leg takes off clear of the obstacle and lands within the leg at constant speed",
      fix: "Lengthen the approach at a constant canter and leave room to land.",
    });
    return { ...refusal, warnings };
  }
  return { success: true, value: best.flight, ...(warnings.length === 0 ? {} : { warnings }) };
}
