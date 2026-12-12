import type {
  IAutoMovieBuiltEnvironmentPlacementBounds,
  IAutoMovieBuiltPlacementBounds,
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { environmentElementPartBounds } from "./environmentElementPartBounds";
import { resolvePlacementBody } from "./resolvePlacementBody";

export function environmentPlacementBounds(
  props: IAutoMovieBuiltEnvironmentPlacementBounds.IProps,
): IAutoMovieResult<IAutoMovieBuiltPlacementBounds | null, IAutoMovieConstraintError, null> {
  const body = resolvePlacementBody({
    environment: props.environment,
    target: props.target,
    parts: (elementId: string): IAutoMovieSubjectBox[] | null =>
      environmentElementPartBounds(props.environment, elementId),
  });
  return body.success ? { ...body, value: body.value?.bounds ?? null } : body;
}
