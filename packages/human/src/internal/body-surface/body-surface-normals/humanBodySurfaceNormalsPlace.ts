import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodySurfaceNormals,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

/** World point of a phase on a sampled station. */
export function humanBodySurfaceNormalsPlace(
  target: IAutoMovieLoftChain,
  sample: IAutoMovieHumanBodySurfaceNormals.IStationSample,
  t: number,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  void target;
  return sample.at(t);
}
