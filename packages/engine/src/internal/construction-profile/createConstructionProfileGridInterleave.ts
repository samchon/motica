import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { createConstructionProfileGridMiddle } from "./createConstructionProfileGridMiddle";

/** Interleave ordered marks with their midpoints, keeping the originals. */
export function createConstructionProfileGridInterleave(
  values: readonly number[],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const result: number[] = [values[0]!];
  for (let i: number = 1; i < values.length; i++) {
    const middle = createConstructionProfileGridMiddle(values[i - 1]!, values[i]!);
    if (!middle.success) return middle;
    result.push(middle.value, values[i]!);
  }
  return { success: true, value: result };
}
