import type { IAutoMovieResult } from "@automovie/interface";

import type {
  AutoMovieEngineMotionKeyCurve,
} from "../../../motion/AutoMovieEngineMotionKeyCurve";
import type { IKernelRefusal } from "../../motion-validation/IKernelRefusal";
import { prepareMotionKeyClock } from "../prepareMotionKeyClock";
import { prepareMotionKeyScalar } from "../prepareMotionKeySegments";
import { paths } from "./paths";
import { timePath } from "./timePath";

/** Prepare scalar playback, tangent admission and closed-segment proofs. */
export function prepare(
  keys: readonly AutoMovieEngineMotionKeyCurve.IKey[],
  options?: AutoMovieEngineMotionKeyCurve.IOptions,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionKeyCurve.IPrepared, never>
  | IKernelRefusal<AutoMovieEngineMotionKeyCurve.RefusalKind> {
  const clock = prepareMotionKeyClock(
    keys.map((key: AutoMovieEngineMotionKeyCurve.IKey): number => key.time),
    timePath,
    "keys.length",
    true,
  );
  if (!clock.success) return clock;
  const compiled = prepareMotionKeyScalar(
    clock.value,
    {
      type: "scalar",
      values: keys.map(
        (key: AutoMovieEngineMotionKeyCurve.IKey): number => key.value,
      ),
      interpolation: keys,
      ...(options?.angle === undefined ? {} : { angle: options.angle }),
    },
    paths,
    options?.peak ?? true,
  );
  return "success" in compiled
    ? compiled
    : { success: true, value: compiled.prepared };
}
