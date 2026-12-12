import type {
  IAutoMovieConstraintError,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieBuiltEnvironment,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import {
  environmentSpacesContentBounds,
} from "./environmentSpacesContentBounds";

export function environmentSpaceContentBounds(
  environment: IAutoMovieBuiltEnvironment,
  spaceId: string,
): IAutoMovieResult<IAutoMovieSubjectBox | null, IAutoMovieConstraintError | IAutoMovieGeometryError> {
  const bounds = environmentSpacesContentBounds(environment, [spaceId]);
  return { ...bounds, value: bounds.value.get(spaceId) ?? null };
}
