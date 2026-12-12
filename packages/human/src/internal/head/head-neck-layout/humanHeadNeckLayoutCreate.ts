import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadNeckLayout,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadNeckLayoutClose } from "./humanHeadNeckLayoutClose";
import { humanHeadNeckLayoutDefine } from "./humanHeadNeckLayoutDefine";

/**
 * Share the identical original arguments between a neck-only and full-head consumer.
 *
 * The existing placement and NeckCurves owner retain every public target,
 * root/quadrature decision, source parameter and failure. This does not
 * prepare a substitute head or postpone work needed by either neck path.
 * A new immutable input owns a fresh preparation; no cross-input cache exists.
 * Bottom, spacing and optional tragion use the input layout's calibration mm;
 * omitted bottom retains y0 and omitted tragion retains the input placement.
 */
export function humanHeadNeckLayoutCreate(
  input: IAutoMovieHumanHeadLayout,
  bottom: number | undefined,
  spacing: number,
  tragion?: number,
): IAutoMovieResult<IAutoMovieHumanHeadNeckLayout.IOutput, IAutoMovieGeometryError> {
  const defined = humanHeadNeckLayoutDefine(input, bottom, spacing, tragion);
  return defined.success ? humanHeadNeckLayoutClose(defined.value) : defined;
}
