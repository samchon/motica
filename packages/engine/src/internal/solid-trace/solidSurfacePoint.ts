import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

/** Read the point-only path when the source provides it. */
export function solidSurfacePoint(
  surface: IAutoMovieSolidSurface,
  station: number,
  phase: number,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  if (surface.point !== undefined) return surface.point(station, phase);
  const sample: ReturnType<typeof surface.jet> = surface.jet(station, phase);
  return sample.success ? { ...sample, value: sample.value.p } : sample;
}
