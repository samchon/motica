import { AutoMovieEngineViewLoft } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanEar,
  IAutoMovieHumanHeadCanonical,
  IAutoMovieHumanHeadComposer,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanPair,
  IAutoMovieResult,
  IAutoMovieViewLoft,
} from "@automovie/interface";

import { humanHeadCanonicalPrepare } from "../head-canonical/humanHeadCanonicalPrepare";

/**
 * Prepare the canonical mass and neck before any regional source is
 * requested.
 *
 * @evidence contracts/common.md#principled-implementation Uses the same neck law, selected tragion, caliper closure and mass source as full composition.
 * @evidence contracts/common.md#clear-and-simple-design Separates canonical material preparation from optional regional authoring.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts A later regional failure cannot create a substitute mass, and this stage claims no completed head tree.
 * @evidence contracts/common.md#meaningful-documentation Input layout and optional original placement laws retain calibration-mm meanings.
 * @evidence contracts/performance.md#efficient-algorithms Caliper and guide preparation run eagerly; the upper tape solve, lower adapter loft and full raw loft run only at their respective explicit demands.
 * @evidence contracts/performance.md#reuse-equivalent-work Original consumers and tree authoring borrow this source directly; selected raw consumers request its single call-owned lazy loft without rebuilding mass or neck.
 * @evidence contracts/performance.md#bound-retention-and-release-resources The caller owns the original source, closed plan and lazy closure; a requested loft is retained only by that same preparation, without a global cache.
 */
export function humanHeadComposerPrepare(
  skeleton: IAutoMovieHumanHeadLayout,
  ears: IAutoMovieHumanPair<IAutoMovieHumanEar>,
  neckBase?: number,
  places?: IAutoMovieHumanHeadComposer.IPlaces,
): IAutoMovieResult<IAutoMovieHumanHeadComposer.IBase, IAutoMovieGeometryError, null> {
  const prepared = humanHeadCanonicalPrepare(skeleton, neckBase, ears, places);
  if (!prepared.success) return prepared;
  const canonical = prepared.value;
  let mass: IAutoMovieViewLoft.IResult | undefined;
  function loft(): IAutoMovieViewLoft.IResult {
    if (mass === undefined)
      mass = AutoMovieEngineViewLoft.create(canonical.closed().tape.part);
    return mass;
  }
  const value: IAutoMovieHumanHeadComposer.IBase = {
    layout: canonical.layout,
    guides: canonical.guides,
    guideCurves: canonical.curves,
    preparationMilliseconds: canonical.preparationMilliseconds,
    lower: canonical.lower,
    lowerSource: canonical.lowerSource,
    tapeInvariant: canonical.tapeInvariant,
    loft,
    neck: canonical.layout.neck.curves ?? null,
    diagnostics: canonical.curves.diagnostics,
    get closureAttempt(): IAutoMovieHumanHeadCanonical.IClosureAttempt {
      return canonical.closureAttempt;
    },
    get calibrated(): boolean {
      return canonical.result !== null;
    },
    get calibration(): IAutoMovieHumanHeadCanonical.IOutput | null {
      return canonical.result;
    },
    closed: canonical.closed,
    /**
     * Observe only this preparation's existing raw result, without preparing
     * one.
     */
    get raw(): IAutoMovieViewLoft.IResult | null {
      return mass ?? null;
    },
  };
  return { success: true, value };
}
