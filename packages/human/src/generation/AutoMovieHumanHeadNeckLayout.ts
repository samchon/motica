import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadNeckLayout,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadNeckLayoutClose } from "../internal/head/head-neck-layout/humanHeadNeckLayoutClose";
import { humanHeadNeckLayoutCreate } from "../internal/head/head-neck-layout/humanHeadNeckLayoutCreate";
import { humanHeadNeckLayoutDefine } from "../internal/head/head-neck-layout/humanHeadNeckLayoutDefine";

/** Original neck placement and its two measured paths, before any cranial caliper, head mass or guide preparation. */
export namespace AutoMovieHumanHeadNeckLayout {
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
  export function create(
    input: IAutoMovieHumanHeadLayout,
    bottom: number | undefined,
    spacing: number,
    tragion?: number,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckLayout.IOutput, IAutoMovieGeometryError> {
    return humanHeadNeckLayoutCreate(input, bottom, spacing, tragion);
  }

  /** Resolve placement and the normal original without requesting the separate base constraint. */
  export function define(
    input: IAutoMovieHumanHeadLayout,
    bottom: number | undefined,
    spacing: number,
    tragion?: number,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckLayout.IOutput, IAutoMovieGeometryError> {
    return humanHeadNeckLayoutDefine(input, bottom, spacing, tragion);
  }

  /** Explicitly close the lower family; a refusal leaves the caller's independent definition intact. */
  export function close(
    prepared: IAutoMovieHumanHeadNeckLayout.IOutput,
  ): IAutoMovieResult<IAutoMovieHumanHeadNeckLayout.IOutput, IAutoMovieGeometryError> {
    return humanHeadNeckLayoutClose(prepared);
  }
}
