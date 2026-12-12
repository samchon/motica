import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IOneFootRootCourse } from "./IOneFootRootCourse";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Apply the existing cubic absorption profile along the incoming tangent. */
export function prepareOneFootLandingCourse(
  root: IAutoMovieVector3,
  incoming: IAutoMovieVector3,
  start: number,
  end: number,
  depth: number,
  share: (ratio: number) => number,
): IAutoMovieResult<IOneFootRootCourse, IAutoMovieMotionError, null> {
  const travel: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    incoming,
    depth / -incoming.y,
  );
  const seconds: number = (3 * depth) / -incoming.y;
  const bottom: number = start + seconds;
  const recovery: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    admitHumanNumericRange("end", end, {
      kind: "range", minimum: bottom, maximum: null, unit: "s", open: "minimum",
    });
  if (!recovery.success) return recovery;
  const lowest: IAutoMovieVector3 = AutoMovieEngineVector3.add(root, travel);
  const rise: number = end - bottom;
  return { success: true, value: {
    bottom,
    position: (t: number): IAutoMovieVector3 =>
      t < bottom
        ? AutoMovieEngineVector3.addScaled(
            root,
            travel,
            1 - (1 - (t - start) / seconds) ** 3,
          )
        : { ...lowest, y: lowest.y + depth * share((t - bottom) / rise) },
    rock: (): number => 0,
  } };
}
