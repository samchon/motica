import type {
  AutoMovieVector2Tuple,
  IAutoMovieCurveLengthMeasurement64,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieViewSection,
} from "@automovie/interface";

import { length as sectionLength } from "../engineViewSectionConic/length";
import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/**
 * Measure two target refinements of the same mapped source.
 *
 * Reports a refusal when either refinement admits no length.
 */
export function measure(
  section: IAutoMovieViewSection.ISection,
  axisScale: IAutoMovieViewSection.IAxisScale = { x: 1, z: 1 },
): IAutoMovieResult<IAutoMovieCurveLengthMeasurement64, IAutoMovieGeometryError, null> {
  const { x, z } = axisScale;
  const metric: AutoMovieVector2Tuple = [x, z];
  const coarse: number | null = sectionLength(section, metric);
  const fine: number | null = sectionLength(section, metric, 5e-8);
  if (coarse === null || fine === null)
    return refuseGeometry(
      "measurement",
      `View section has no admitted native length in the metric [${x}, ${z}]`,
      { path: "axisScale", value: axisScale },
    );
  return {
    success: true,
    value: { lengthMm: fine, differenceMm: Math.abs(fine - coarse) },
  };
}
