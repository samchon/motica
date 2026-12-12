import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanManoeuvre,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { STEP as HUMAN_CROWD_STEP } from "../gait-admission/human-crowd/STEP";
import { half as humanCrowdHalf } from "../gait-admission/human-crowd/half";
import type { ICrossingWalker } from "./ICrossingWalker";
import type { IEnsemble as IManoeuvreCrossingsEnsemble } from "./manoeuvre-crossings/IEnsemble";
import type { IMember as IManoeuvreCrossingsMember } from "./manoeuvre-crossings/IMember";
import { prepareCrossingWalker } from "./prepareCrossingWalker";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a manoeuvre whose ways cross: each member read on its way at its
 * travel's speed from its delay, every 1/24 s, against every other.
 */
export function manoeuvreCrossings(
  ensemble: IManoeuvreCrossingsEnsemble,
  parts: readonly IAutoMovieMotionHumanManoeuvre.IPart[],
  speeds: readonly number[],
  at: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const members: readonly IManoeuvreCrossingsMember[] = ensemble.members;
  // One record per part, in the parts' order: its member, the place it stands
  // at the word and ends on, and where it is at a time after the word.
  const walkers: ICrossingWalker[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const [i, part] of parts.entries()) {
    const prepared: ReturnType<typeof prepareCrossingWalker> = prepareCrossingWalker(part, members[i]!, speeds[i]!, at);
    warnings.push(...(prepared.warnings ?? []));
    if (!prepared.success) return warnings.length === 0 ? prepared : { ...prepared, warnings };
    walkers.push(prepared.value);
  }
  const end: number = Math.max(
    0,
    ...walkers.map((walker: ICrossingWalker): number => walker.end),
  );
  const n: number = walkers.length;
  const floor: number[][] = [];
  for (let i: number = 0; i < n; ++i) {
    floor.push([]);
    for (let j: number = 0; j < n; ++j) {
      const a0: IAutoMovieVector3 = walkers[i]!.first;
      const b0: IAutoMovieVector3 = walkers[j]!.first;
      const a1: IAutoMovieVector3 = walkers[i]!.last;
      const b1: IAutoMovieVector3 = walkers[j]!.last;
      floor[i]!.push(
        Math.min(
          humanCrowdHalf(walkers[i]!.member) +
            humanCrowdHalf(walkers[j]!.member),
          Math.hypot(a0.x - b0.x, a0.z - b0.z),
          Math.hypot(a1.x - b1.x, a1.z - b1.z),
        ),
      );
    }
  }
  for (let t: number = 0; t <= end + 1e-9; t += HUMAN_CROWD_STEP) {
    const points: IAutoMovieVector3[] = walkers.map(
      (walker: ICrossingWalker): IAutoMovieVector3 => walker.where(t),
    );
    for (let i: number = 0; i < n; ++i)
      for (let j: number = i + 1; j < n; ++j) {
        const d: number = Math.hypot(
          points[i]!.x - points[j]!.x,
          points[i]!.z - points[j]!.z,
        );
        if (d < floor[i]![j]! - 1e-3) {
          const refusal: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
            kind: "participant",
            performer: walkers[i]!.member.subject,
            axis: `${ensemble.input.id}.manoeuvre`,
            value: walkers[j]!.member.subject,
            reason: `${walkers[i]!.member.subject} and ${walkers[j]!.member.subject} come ${d.toFixed(3)} m apart ${t.toFixed(3)} s after the word, closer than ${floor[i]![j]!.toFixed(3)} m: their ways cross`,
            fix: "step off in another order, or let the crowd's steering take the crossing (path: steered)",
          }, at + t, points[i]!);
          return warnings.length === 0 ? refusal : { ...refusal, warnings };
        }
      }
  }
  return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };
}
