import type { IAutoMovieArchetypeError } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { EQUINE_JUMP_LONGEST } from "./EQUINE_JUMP_LONGEST";
import { EQUINE_JUMP_SPOTS } from "./EQUINE_JUMP_SPOTS";
import type { IEquineJumpCandidate } from "./IEquineJumpCandidate";
import type { IEquineJumpFlight } from "./IEquineJumpFlight";
import type { IEquineJumpRequest } from "./IEquineJumpRequest";
import type { IEquineJumpSpot } from "./IEquineJumpSpot";
import type { IEquineJumpTrial } from "./IEquineJumpTrial";
import type { IEquineObstacleObstacle } from "./IEquineObstacleObstacle";
import type { IEquineObstacleSample } from "./IEquineObstacleSample";
import type { PrepareEquineJumpTrial } from "./PrepareEquineJumpTrial";
import { flownEquineJump } from "./flownEquineJump";
import { leastEquineFlight } from "./leastEquineFlight";

/**
 * One candidate takeoff stride's best spot: the approach's strides lengthen or
 * shorten, each within the gait's declared timing spread at its speed, spread
 * from the leg's start to the push-off, to bring the takeoff to the spot whose
 * flight is least.
 *
 * Riders and horses adjust the approach's strides to meet a fence's takeoff;
 * here the adjustment is bounded by the measured between-horse spread of stride
 * time at the speed (`AutoMovieArchetypeQuadrupedGait.ITiming.deviation`), so
 * every adjusted stride keeps a measured clock.
 * @param request The admitted jump.
 * @param plan The trajectory plan.
 * @param trial Assemble the ride with moved landings, without a hold or with a
 * flight's.
 * @param candidate The candidate's event phases.
 * @param gait The candidate stride's gait.
 * @returns The spot's flight and seconds, the trial's finding, or an admitted
 * search without a spot that clears the first obstacle within the leg.
 */
export function spotEquineTakeoff(
  request: IEquineJumpRequest,
  plan: AutoMovieArchetypeTrajectory.IPlan,
  trial: PrepareEquineJumpTrial,
  candidate: IEquineJumpCandidate,
  gait: AutoMovieArchetypeQuadrupedGait.Gait,
): AutoMovieArchetype.IAdmission<IEquineJumpSpot | undefined> {
  const approach: AutoMovieArchetype.IAdmission<IEquineJumpTrial> = trial(candidate.moved, undefined);
  if (!approach.success) return approach;
  const warnings: IAutoMovieArchetypeError[] = [...(approach.warnings ?? [])];
  const unflown: IEquineJumpTrial = approach.value;
  function at(phase: number): number {
    return unflown.strides.secondsAt(phase);
  }
  // A takeoff at or past the first obstacle has nothing left to jump.
  if (plan.at(at(candidate.takeoff)).distance >= request.obstacles[0]!.from)
    return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };
  const nominal: IEquineJumpFlight = flownEquineJump(
    unflown.strides,
    candidate,
    EQUINE_JUMP_LONGEST,
  );
  const flown: AutoMovieArchetype.IAdmission<IEquineJumpTrial> = trial(candidate.moved, nominal);
  warnings.push(...(flown.warnings ?? []));
  if (!flown.success) return { ...flown, warnings };
  const midair: IEquineObstacleSample = flown.value.sample(
    nominal.hold.start + nominal.hold.duration / 2,
  );

  // The adjustment's reach on each side, from the declared spread of stride time.
  const push: number = at(candidate.push);
  const window: number =
    push - Math.max(unflown.clock.start, plan.when(request.start));
  const reading: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.ITiming> =
    unflown.clock.timing[gait](push);
  warnings.push(...(reading.warnings ?? []));
  if (!reading.success) return { ...reading, warnings };
  const timing: AutoMovieArchetypeQuadrupedGait.ITiming = reading.value;
  const shifts: number[] = [0];
  if (window > 0 && timing.deviation > 0 && timing.stride > timing.deviation)
    for (const sign of [-1, 1]) {
      const reach: number =
        window *
        (1 - timing.stride / (timing.stride + sign * timing.deviation));
      for (let k: number = 1; k <= EQUINE_JUMP_SPOTS; k++)
        shifts.push((reach * k) / EQUINE_JUMP_SPOTS);
    }

  // A gap's landing is read once, where the unheld ride lands its first fore.
  const landed: IEquineObstacleSample | undefined = request.obstacles.some(
    (obstacle: IEquineObstacleObstacle): boolean => obstacle.top === 0,
  )
    ? unflown.sample(at(candidate.landing))
    : undefined;
  let best: IEquineJumpSpot | undefined;
  for (const shift of shifts) {
    const seconds: number | undefined = leastEquineFlight(
      request,
      plan,
      unflown,
      candidate,
      midair,
      unflown.centre,
      landed,
      shift,
    );
    if (seconds !== undefined && (best === undefined || seconds < best.seconds))
      best = {
        seconds,
        flight: flownEquineJump(
          unflown.strides,
          candidate,
          seconds,
          shift,
          window,
        ),
      };
  }
  return { success: true, value: best, ...(warnings.length === 0 ? {} : { warnings }) };
}
