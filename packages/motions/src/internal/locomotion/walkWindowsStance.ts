import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanWalkFoot,
  IAutoMovieMotionHumanWalkSteps,
} from "@automovie/interface";

import { WALK_WINDOWS_STEP } from "./WALK_WINDOWS_STEP";
import type { WalkWindowsReadStance as ReadStance } from "./WalkWindowsReadStance";
import { walkReachFootPivot } from "./walkReachFootPivot";

/**
 * Prepare a foot's stances. Returns the reader of one stance's windows: a
 * `plant`, but a `pivot` for each span in which the foot spins on its pad.
 * A forefoot stance retains the same ground-facing articulated toe pad while
 * the midfoot rocks about the metatarsophalangeal joint above it.
 */
export function walkWindowsStance(
  steps: IAutoMovieMotionHumanWalkSteps.IPlan,
  side: AutoMovieHumanSide,
): ReadStance {
  const duration: number = steps.end;
  const part: "leftFoot" | "rightFoot" =
    side === "left" ? "leftFoot" : "rightFoot";
  function spins(t: number, foot: IAutoMovieMotionHumanWalkFoot.IScheduled): boolean {
    return walkReachFootPivot(steps.yaw(t), foot) !== 0;
  }
  function window(
    spinning: boolean,
    start: number,
    end: number,
    forefoot: boolean,
  ): IAutoMovieMotionHumanContactWindow {
    return {
      part,
      kind: spinning ? "pivot" : "plant",
      start: start / duration,
      end: end / duration,
      support: { kind: "ground" },
      ...(forefoot ? { socket: "toe" } : {}),
    };
  }
  return (
    first: number,
    end: number,
  ): IAutoMovieMotionHumanContactWindow[] => {
    const windows: IAutoMovieMotionHumanContactWindow[] = [];
    const initial: IAutoMovieMotionHumanWalkFoot.IScheduled = steps.foot(side, first);
    const forefoot: boolean = initial.forefoot === true;
    let start: number = first;
    let spinning: boolean = spins(first, initial);
    for (
      let t: number = first + WALK_WINDOWS_STEP;
      t < end - 1e-9;
      t += WALK_WINDOWS_STEP
    ) {
      const now: boolean = spins(t, steps.foot(side, t));
      if (now === spinning) continue;
      windows.push(window(spinning, start, t, forefoot));
      start = t;
      spinning = now;
    }
    return [...windows, window(spinning, start, end, forefoot)];
  };
}
