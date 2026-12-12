import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidSurface } from "@automovie/interface";

import { solidSurfacePoint } from "../solid-trace/solidSurfacePoint";
import { CONSTRUCTION_VIEWS_SCALE } from "./CONSTRUCTION_VIEWS_SCALE";

/*
 * Evaluate one ring of a surface at uniform phases into a buffer in metres.
 * Parameter surface: The surface, read through `point` when it has one and
 * `jet(...).p` otherwise.
 * Parameter station: The ring's station, mm.
 * Parameter ring: Flat xyz buffer of three components per phase; its length sets
 * the phase count.
 */
export function sampleConstructionCurvesSampleRing(
  surface: IAutoMovieSolidSurface,
  station: number,
  ring: Float64Array,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  /*
   * Samples around the ring.
   */
  const phases: number = ring.length / 3;

  for (let k: number = 0; k < phases; ++k) {
    /*
     * Phase of this sample, radians; `4 k / phases` is a whole number at each
     * quarter, so a quarter is exactly `q pi / 2`.
     */
    const phase: number = (Math.PI / 2) * ((4 * k) / phases);

    /*
     * The surface's point there, mm; possibly a vector the surface reuses, so
     * it is read at once.
     */
    const sampled = solidSurfacePoint(surface, station, phase);
    if (!sampled.success) return sampled;
    const point = sampled.value;
    for (let axis: number = 0; axis < 3; ++axis)
      ring[3 * k + axis] =
        point[axis]! / CONSTRUCTION_VIEWS_SCALE;
  }
  return { success: true, value: null };
}
