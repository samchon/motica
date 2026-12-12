import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanParameters,
  IAutoMovieHumanSkeleton,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSkeletonPrepare } from "./humanSkeletonPrepare";

/**
 * Derive one lightweight Human skeleton and apply its supplied pose. Omitted
 * pose fields use anatomical neutral. Bounds are applied by default. Pass
 * false to evaluate the requested scalars directly. Returns bind bones, posed
 * placements and the changed clamp requests.
 */
export function humanSkeletonGenerate(
  params: IAutoMovieHumanParameters,
  clamp: boolean = true,
): IAutoMovieResult<IAutoMovieHumanSkeleton.IOutput, IAutoMovieGeometryError, null> {
  const prepared = humanSkeletonPrepare(params);
  return prepared.success
    ? { success: true, value: prepared.value(params.pose ?? {}, clamp) }
    : prepared;
}
