import type {
  IAutoMovieGeometryError,
  IAutoMovieRealizeConvexSupportLoft,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineConvexSupportLoft";

/** Realize authored cubic support fields as open lateral geometry. */
export namespace AutoMovieEngineConvexSupportLoft {
  /**
   * Tell whether the six support-loft controls lie in their supported domains.
   *
   * Tolerance and work caps are positive, the direction sine lies in `(0, 1)`,
   * and a zero event budget is valid. The plane cap is not compared with a
   * recipe.
   */
  export function isValidControls(
    controls: IAutoMovieRealizeConvexSupportLoft.IControls,
  ): boolean {
    return implementation.isValidControls(controls);
  }

  /**
   * Generate an open lateral mesh from cubic support coefficients.
   *
   * Sections intersect fixed oriented unit half-planes in XZ. Boundary events
   * mark changes in active constraints, not physical branches or cavities. Root
   * classification is binary64, refusing unresolved charts and exhausted
   * budgets. Normals come from the face equations; caps and interior are not
   * emitted. The chord bound covers interpolation only, not event isolation,
   * roundoff or source fit.
   *
   * A failure retains the completed lateral intervals, if any.
   */
  export function realize(
    input: IAutoMovieRealizeConvexSupportLoft.IInput,
  ): IAutoMovieResult<
    IAutoMovieRealizeConvexSupportLoft.IResult,
    IAutoMovieGeometryError,
    IAutoMovieRealizeConvexSupportLoft.IResult | null
  > {
    return implementation.realize(input);
  }
}
