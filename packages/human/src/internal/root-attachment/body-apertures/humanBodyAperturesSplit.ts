import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { HUMAN_BODY_APERTURES_SPACING } from "./HUMAN_BODY_APERTURES_SPACING";

/**
 * Split every interval whose end or middle ring is near into SPACING mm
 * steps.
 */
export function humanBodyAperturesSplit(
  heights: readonly number[],
  near: (s: number) => IAutoMovieResult<boolean, IAutoMovieGeometryError, null>,
  count: (a: number, b: number) => number = (a: number, b: number): number =>
    Math.ceil((b - a) / HUMAN_BODY_APERTURES_SPACING),
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const out: number[] = [heights[0]!];
  const warnings: IAutoMovieGeometryError[] = [];
  const marked: boolean[] = [];
  for (const height of heights) {
    const read: ReturnType<typeof near> = near(height);
    if (read.warnings !== undefined) warnings.push(...read.warnings);
    if (!read.success) return { ...read, warnings };
    marked.push(read.value);
  }
  for (let k: number = 0; k + 1 < heights.length; k++) {
    const a: number = heights[k]!;
    const b: number = heights[k + 1]!;
    // An interval no longer than the spacing whose ends are not near is not
    // near in the middle either: the reach round an opening is wider.
    let split: boolean = marked[k]! || marked[k + 1]!;
    if (!split && b - a > HUMAN_BODY_APERTURES_SPACING) {
      const mid: ReturnType<typeof near> = near((a + b) / 2);
      if (mid.warnings !== undefined) warnings.push(...mid.warnings);
      if (!mid.success) return { ...mid, warnings };
      split = mid.value;
    }
    if (split) {
      const steps: number = count(a, b);
      for (let i: number = 1; i < steps; i++)
        out.push(a + ((b - a) * i) / steps);
    }
    out.push(b);
  }
  return { success: true, value: out, warnings };
}
