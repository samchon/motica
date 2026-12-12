import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

/** Read one source position, keeping the original jet failures. */
export function solidMeshTessellatePoint(
  surface: IAutoMovieSolidSurface,
  u: number,
  v: number,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  const jet = surface.jet(u, v);
  return jet.success ? { ...jet, value: jet.value.p } : jet;
}
