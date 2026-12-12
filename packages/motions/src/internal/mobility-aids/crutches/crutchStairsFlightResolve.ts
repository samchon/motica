import type { IAutoMovieMotionHumanCrutchStairs } from "@automovie/interface";

import type { ICrutchStairsFlightClimb } from "./ICrutchStairsFlightClimb";
import type { ICrutchStairsFlightMove } from "./ICrutchStairsFlightMove";
import { START } from "./crutchStairsFlightResolve-operations/START";
import { HumanMotionBound } from "../../human-refusal-diagnostics/HumanMotionBound";

/**
 * The climb's shape and clock from its parameters.
 *
 *   Going up the sound foot steps first, then the crutches; going down the
 *   crutches first.
 *
 * @param params The climb.
 * @param hipHeight The body's hip height, metres, or none for a track.
 * @param footLength The body's foot length, metres, or none for a track.
 * @returns The resolved climb.
 * @throws Where the climb's own bounds refuse: a riser above 0.35 of the hip
 *   height, a tread shorter than 0.6 of the foot, a rounded count below one
 *   or a step of no time.
 */
export function crutchStairsFlightResolve(
  params: IAutoMovieMotionHumanCrutchStairs,
  hipHeight: number | undefined,
  footLength: number | undefined,
): ICrutchStairsFlightClimb {
  const count: number = HumanMotionBound.whole(
    "count",
    params.count,
  );
  const riser: number = params.riser ?? 0.17;
  const tread: number = params.tread ?? 0.28;
  if (hipHeight !== undefined)
    HumanMotionBound.within("riser", riser, 0, 0.35 * hipHeight, "m", "minimum");
  if (footLength !== undefined)
    HumanMotionBound.least("tread", tread, 0.6 * footLength, "m");
  const step: number = params.duration ?? 2;
  HumanMotionBound.above("seconds", step, 0, "s");
  const sign: number = (params.direction ?? "up") === "up" ? 1 : -1;
  const ready: number = step / 4;
  const moves: ICrutchStairsFlightMove[] = Array.from(
    { length: count },
    (_v: unknown, i: number): ICrutchStairsFlightMove => {
      const t: number = ready + i * step;
      return sign > 0
        ? { start: t + step / 2, end: t + step, level: i }
        : { start: t, end: t + step / 2, level: i };
    },
  );
  return {
    sign,
    riser,
    tread,
    start: params.start ?? START,
    ready,
    step,
    moves,
  };
}
