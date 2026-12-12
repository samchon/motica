import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/** Admit reduced phase widths over one normalized turn. */
export function admitNormalizedPhases64(
  widths: readonly number[],
  count: number,
  path: string,
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  if (count < 1 || widths.length !== count)
    return refuseGeometry("surface", "Phase widths must match the polynomial spans", { path, value: widths });
  const knots: number[] = [0];
  for (let i: number = 0; i < count; ++i) {
    const width: number = widths[i]!;
    const next: number = knots[i]! + width;
    if (width <= 0 || next <= knots[i]!)
      return refuseGeometry("surface", "Phase widths require a resolvable positive partition", {
        path: `${path}[${i}]`,
        value: width,
      });
    knots.push(next);
  }
  if (
    Math.abs(knots[count]! - 1) > 64 * count * Number.EPSILON ||
    knots[count - 1]! >= 1
  )
    return refuseGeometry("surface", "Phase widths must cover one normalized turn", { path, value: widths });
  knots[count] = 1;
  return { success: true, value: knots };
}
