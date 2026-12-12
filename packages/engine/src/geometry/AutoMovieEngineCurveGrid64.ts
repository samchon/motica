import type {
  IAutoMovieCurveGrid64,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/curve/engineCurveGrid64";

/** Deterministic interpolation and tessellation of corresponding curve paths. */
export namespace AutoMovieEngineCurveGrid64 {
  /** Tessellate a curve grid or report the refused chart or work budget. */
  export function tessellate(
    input: IAutoMovieCurveGrid64.IInput,
  ): IAutoMovieResult<IAutoMovieCurveGrid64.IResult, IAutoMovieGeometryError, null> {
    return implementation.tessellate(input);
  }
}
