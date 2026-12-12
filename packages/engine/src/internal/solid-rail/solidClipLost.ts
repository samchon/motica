import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidCycle } from "@automovie/interface";

import { solidCycleRead } from "../solid-cycle/solidCycleRead";
import { solidCycleShift } from "../solid-cycle/solidCycleShift";
import { SOLID_CLIP_SIDE } from "./SOLID_CLIP_SIDE";

/**
 * Count the points trim `old` removes that the candidate would keep.
 *
 * One probe sits beside each segment's middle on the removed side, a
 * quarter of its chart length off. A candidate removing at least as much
 * keeps none.
 */
export function solidClipLost(
  old: IAutoMovieSolidCycle.ICycle,
  candidate: IAutoMovieSolidCycle.ICycle,
  period: number | undefined,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  let count: number = 0;
  const n: number = old.chart.length;
  for (let k: number = 0; k < n; k++) {
    const a: [number, number] = old.chart[k]!;
    const raw: [number, number] = old.chart[(k + 1) % n]!;
    const b: [number, number] = [raw[0], solidCycleShift(raw[1], a[1], period)];
    const middle: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const off: [number, number] = [
      -SOLID_CLIP_SIDE * (b[1] - a[1]),
      SOLID_CLIP_SIDE * (b[0] - a[0]),
    ];
    if (Math.hypot(off[0], off[1]) <= 0) continue;
    const plus: [number, number] = [middle[0] + off[0], middle[1] + off[1]];
    const minus: [number, number] = [middle[0] - off[0], middle[1] - off[1]];
    const keepsPlus: ReturnType<typeof solidCycleRead> = solidCycleRead(old, plus[0], plus[1], period);
    if (!keepsPlus.success) return keepsPlus;
    const keepsMinus: ReturnType<typeof solidCycleRead> = solidCycleRead(old, minus[0], minus[1], period);
    if (!keepsMinus.success) return keepsMinus;
    if (keepsPlus.value === keepsMinus.value) continue;
    const removed: [number, number] = keepsPlus.value ? minus : plus;
    const regained: ReturnType<typeof solidCycleRead> = solidCycleRead(candidate, removed[0], removed[1], period);
    if (!regained.success) return regained;
    if (regained.value) count++;
  }
  return { success: true, value: count };
}
