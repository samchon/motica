import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { mirrorHumanSide } from "../bone-symmetry/mirrorHumanSide";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IBaseRopeStation } from "./IBaseRopeStation";

/**
 * Lay the changing hand stations of an upright rope climb in world metres.
 *
 * Start with the right hand at `upper` and the left one stride below it.
 * Keep the upright rope planner's alternating passes for whole strides.
 * At a fractional end, move the leading hand first, then the other. Both
 * hands finish one stride apart, and the pair advances by exactly `rise`.
 * Prepare one station per hand move. Playback only reads the fitted keys.
 */
export function prepareBaseRopeStations(
  upper: number,
  stride: number,
  rise: number,
): IAutoMovieResult<readonly IBaseRopeStation[], IAutoMovieMotionError, null> {
  if (rise === 0) return { success: true, value: [] };
  const lower: number = upper - stride;
  if (stride <= 0 || lower === upper)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "rope.step",
      value: stride,
      reason: "the rope stride must separate the two hand stations",
      fix: "give the rope a positive grip spacing in metres",
    });

  const direction: number = rise > 0 ? 1 : -1;
  const opening: number = rise > 0 ? upper : lower;
  const terminal: number = opening + rise;
  let leading: AutoMovieHumanSide = rise > 0 ? "right" : "left";
  let current: number = opening;
  const stations: IBaseRopeStation[] = [];
  const passes: number = Math.floor(Math.abs(rise) / stride);
  for (let i: number = 1; i <= passes; ++i) {
    const height: number = opening + direction * i * stride;
    if (direction * (height - terminal) > 0) break;
    leading = mirrorHumanSide(leading);
    current = height;
    stations.push({ side: leading, height });
  }
  if (current !== terminal)
    stations.push(
      { side: leading, height: terminal },
      { side: mirrorHumanSide(leading), height: terminal - direction * stride },
    );
  return { success: true, value: stations };
}
