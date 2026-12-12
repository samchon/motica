import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  AutoMovieEngineMotionKeyCurve,
} from "../../../motion/AutoMovieEngineMotionKeyCurve";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { prepareMotionKeyClock } from "../prepareMotionKeyClock";
import { prepareMotionKeyVector } from "../prepareMotionKeySegments";
import { paths } from "./paths";
import { timePath } from "./timePath";

/** Prepare vector playback on one clock and certify Euclidean speed. */
export function prepareVector(
  keys: readonly AutoMovieEngineMotionKeyCurve.IVectorKey[],
  options?: AutoMovieEngineMotionKeyCurve.IPeakOptions,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionKeyCurve.IPreparedVector, never>
  | IKernelRefusal<AutoMovieEngineMotionKeyCurve.RefusalKind> {
  const clock = prepareMotionKeyClock(
    keys.map(
      (key: AutoMovieEngineMotionKeyCurve.IVectorKey): number => key.time,
    ),
    timePath,
    "keys.length",
    true,
  );
  if (!clock.success) return clock;
  const compiled = prepareMotionKeyVector(
    clock.value,
    {
      type: "vector",
      values: keys.map(
        (key: AutoMovieEngineMotionKeyCurve.IVectorKey): IAutoMovieVector3 => key.value,
      ),
      interpolation: keys,
    },
    paths,
    options?.peak ?? true,
  );
  return "success" in compiled
    ? compiled
    : { success: true, value: compiled.prepared };
}
