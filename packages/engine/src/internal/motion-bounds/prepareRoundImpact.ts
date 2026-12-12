import type {
  IAutoMovieResult,
  IAutoMoviePhysicalShapeCapsule,
  IAutoMoviePhysicalShapeSphere,
} from "@automovie/interface";

import type { AutoMovieEngineMotionBound } from "../../geometry/AutoMovieEngineMotionBound";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { bindRoundShapes } from "./bindRoundShapes";
import { prepareRoundShape } from "./prepareRoundShape";

/** Bind a sphere or capsule pair before binding its world paths. */
export function prepareRoundImpact(
  a: IAutoMoviePhysicalShapeSphere | IAutoMoviePhysicalShapeCapsule,
  b: IAutoMoviePhysicalShapeSphere | IAutoMoviePhysicalShapeCapsule,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionBound.IImpactBinding, never>
  | IKernelRefusal<"pair"> {
  const first = prepareRoundShape(a, "a");
  if (!first.success) return first;
  const second = prepareRoundShape(b, "b");
  if (!second.success) return second;
  return { success: true, value: bindRoundShapes(first.value, second.value) };
}
