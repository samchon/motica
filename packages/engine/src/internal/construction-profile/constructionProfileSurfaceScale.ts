import type { AutoMovieVector2Tuple, IAutoMovieConstructionProfileSource } from "@automovie/interface";

/*
 * Actual affine clock scaling applies only to the corresponding derivative
 * order.
 */
export function constructionProfileSurfaceScale(
  value: IAutoMovieConstructionProfileSource.ILocalVector,
  factor: number,
): AutoMovieVector2Tuple {
  return [factor * value.u, factor * value.v];
}
