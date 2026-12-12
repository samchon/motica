import { AutoMovieEngineMotionBound } from "@automovie/engine";
import type { IAutoMovieMotionInterval } from "@automovie/interface";

import { HUMAN_GROUP_FIXED_TRANSLATION_CELL as FIXED } from "./HUMAN_GROUP_FIXED_TRANSLATION_CELL";
import type { IHumanGroupTranslation as ITranslation } from "./IHumanGroupTranslation";
import type { IHumanGroupTranslationCell as ITranslationCell } from "./IHumanGroupTranslationCell";
import { boundHumanGroupCurve as bound } from "./boundHumanGroupCurve";

/**
 * Bound relative motion on one cell of each displayed path. Shared powers
 * cancel before bounding a derivative. On different origins, the two bounds
 * add, as in FCL's conservative advancement.
 *
 * @see {@link https://github.com/flexible-collision-library/fcl/blob/ae86ecde788086110f8a4cea54ae1949df8a21d3/include/fcl/narrowphase/detail/traversal/distance/shape_conservative_advancement_traversal_node-inl.h | FCL, BSD-3-Clause}
 */
export function prepareHumanGroupTravel(
  left: ITranslation,
  right: ITranslation,
  window: IAutoMovieMotionInterval,
  additionalSpeed: number = 0,
): AutoMovieEngineMotionBound.IWindow | undefined {
  const a: ITranslationCell = left.cell(window.start);
  const b: ITranslationCell = right.cell(window.start);
  const base: number | undefined = a.origin === b.origin
    ? additionalSpeed
    : bound(b, FIXED, window.end, additionalSpeed);
  if (base === undefined) return undefined;
  const speed: number | undefined =
    a.origin === b.origin
      ? bound(a, b, window.end, base)
      : bound(a, FIXED, window.end, base);
  if (speed === undefined) return undefined;
  const travel = AutoMovieEngineMotionBound.prepare([{ ...window, speed }]);
  if (!travel.success || travel.value === null) return undefined;
  const covered = travel.value.prepareWindow(window);
  return covered.success ? (covered.value ?? undefined) : undefined;
}
