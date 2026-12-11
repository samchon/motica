import type { AutoMovieVector3Tuple, IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import { sampler } from "../engineLoftPoint/sampler";

/** Sample a section's world points at the given phases. */
export function ring(
  chain: IAutoMovieLoftChain,
  s: number,
  phases: readonly number[],
): IAutoMovieResult<AutoMovieVector3Tuple[], IAutoMovieGeometryError, null> {
  const point: ReturnType<typeof sampler> = sampler(chain, s);
  if (!point.success) return point;
  const points: AutoMovieVector3Tuple[] = [];
  let warnings: IAutoMovieGeometryError[] | undefined;
  for (const phase of phases) {
    const sampled: ReturnType<typeof point.value> = point.value(phase);
    if (sampled.warnings !== undefined) {
      warnings ??= [...(point.warnings ?? [])];
      warnings.push(...sampled.warnings);
    }
    if (!sampled.success) {
      if (warnings !== undefined) return { ...sampled, warnings };
      return point.warnings === undefined ? sampled : { ...sampled, warnings: point.warnings };
    }
    points.push(sampled.value);
  }
  return warnings === undefined ? { ...point, value: points } : { success: true, value: points, warnings };
}
