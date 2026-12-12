import { AutoMovieEngineLoftSection } from "@automovie/engine";
import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import { humanBodySurfaceReadEndHeight } from "../body-surface-read/humanBodySurfaceReadEndHeight";

/**
 * Read the actual explicit regular section, independently of physical station
 * jets. Native conic principal sections have distinct cardinal values.
 * Genuine legacy absence keeps its previous endpoint policy; no retained
 * source domain is bypassed to replay an unavailable cap.
 */
export function humanBodySurfacePositiveEnd(
  target: IAutoMovieLoftChain,
  end: "bottom" | "top",
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  const prepared: ReturnType<typeof AutoMovieEngineLoftSection.phase> =
    AutoMovieEngineLoftSection.phase(
      target,
      humanBodySurfaceReadEndHeight(target, end),
    );
  if (!prepared.success) return prepared;
  const source: typeof prepared.value = prepared.value;
  if (source === null) return { ...prepared, value: false };
  const warnings: IAutoMovieGeometryError[] = [...(prepared.warnings ?? [])];
  const origin: ReturnType<typeof source> = source(0);
  if (origin.warnings !== undefined) warnings.push(...origin.warnings);
  if (!origin.success) return { ...origin, warnings };
  const first: readonly number[] = origin.value.p;
  for (const phase of [Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    const sample: ReturnType<typeof source> = source(phase);
    if (sample.warnings !== undefined) warnings.push(...sample.warnings);
    if (!sample.success) return { ...sample, warnings };
    if (sample.value.p.some((value: number, axis: number): boolean => value !== first[axis]))
      return { success: true, value: true, warnings };
  }
  return { success: true, value: false, warnings };
}
