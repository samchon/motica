import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSplitBand,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { railAtConstructionSplitBand } from "../construction-split/railAtConstructionSplitBand";
import { solidSurfacePoint } from "../solid-trace/solidSurfacePoint";
import { correspondenceConstructionPortCurveLengths } from "./correspondenceConstructionPortCurveLengths";
import { correspondenceConstructionPortCurvePhases } from "./correspondenceConstructionPortCurvePhases";

/** Match each loop point to its rail phase, retaining findings in probe order. */
export function correspondenceConstructionPortCurve(
  child: IAutoMovieConstructionSplitBand.ISide,
  loop: readonly AutoMovieVector3Tuple[],
  kind: "angle" | "length",
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const warnings: IAutoMovieGeometryError[] = [];
  function at(psi: number): ReturnType<typeof solidSurfacePoint> {
    const station: ReturnType<typeof railAtConstructionSplitBand> =
      railAtConstructionSplitBand(child, psi);
    if (!station.success) return station;
    if (station.warnings !== undefined) warnings.push(...station.warnings);
    const point: ReturnType<typeof solidSurfacePoint> =
      solidSurfacePoint(child.surface, station.value, psi);
    if (point.success && point.warnings !== undefined) warnings.push(...point.warnings);
    return point;
  }
  const result: IAutoMovieResult<number[], IAutoMovieGeometryError, null> =
    kind === "length"
      ? correspondenceConstructionPortCurveLengths(at, loop)
      : correspondenceConstructionPortCurvePhases(at, loop);
  if (warnings.length === 0) return result;
  if (result.warnings !== undefined) warnings.push(...result.warnings);
  return { ...result, warnings };
}
