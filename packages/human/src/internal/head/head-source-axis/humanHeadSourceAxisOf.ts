import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewParallelAxis,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionParallelAxis,
  IAutoMovieViewAxis,
  IAutoMovieViewParallelAxis,
} from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Prepare authored world-mm origin curves and fixed unit chart directions.
 *
 * @evidence contracts/common.md#principled-implementation Preserves each original coordinate parameter and fixed basis through the engine's mm-to-metre source conversion and factory.
 * @evidence contracts/common.md#clear-and-simple-design Returns the actual factory axis or throws its named source failure.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Never reconstructs an axis from sampled frames or suppresses a failed source premise.
 * @evidence contracts/common.md#meaningful-documentation States units and the distinction between authored source curves and arbitrary frame functions.
 * @evidence contracts/performance.md#efficient-algorithms O(n) source conversion followed by the engine's linear preparation.
 * @evidence contracts/performance.md#reuse-equivalent-work The tree later retrieves the original declaration from this exact axis identity.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Only the returned axis and its owned engine metadata survive.
 */
export function humanHeadSourceAxisOf(
  origin: IAutoMovieViewParallelAxis.IOrigin,
  u: AutoMovieVector3Tuple,
  v: AutoMovieVector3Tuple,
): IAutoMovieViewAxis.IAxis {
  const declaration: IAutoMovieConstructionParallelAxis = {
    type: "parallel",
    origin: {
      x: AutoMovieEngineViewOutline.scale(origin.x, 0.001, 0.001),
      y: AutoMovieEngineViewOutline.scale(origin.y, 0.001, 0.001),
      z: AutoMovieEngineViewOutline.scale(origin.z, 0.001, 0.001),
    },
    u: { x: u[0], y: u[1], z: u[2] },
    v: { x: v[0], y: v[1], z: v[2] },
  };
  const axisResult = AutoMovieEngineViewParallelAxis.from(declaration);
  if (!axisResult.success) throw new Error(`Head source axis: ${humanResultReason(axisResult)}`);
  return axisResult.value;
}
