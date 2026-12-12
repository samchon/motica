import type { IAutoMovieEvaluateSupportSection, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { createSupportSectionQuery } from "./createSupportSectionQuery";

export function evaluateSupportSection(
  input: IAutoMovieEvaluateSupportSection.IInput,
): IAutoMovieResult<IAutoMovieEvaluateSupportSection.IResult, IAutoMovieGeometryError, null> {
  return createSupportSectionQuery(input)(input.offsets);
}
