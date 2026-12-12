import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IOneFootRebound } from "./IOneFootRebound";
import type { IOneFootRootCourse } from "./IOneFootRootCourse";
import type { IOneFootTakeoff } from "./IOneFootTakeoff";
import { prepareJumpPath } from "./prepareJumpPath";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare the same quintic compression and release for a still or moving entry. */
export function prepareOneFootPushCourse(
  root: IAutoMovieVector3,
  v0: IAutoMovieVector3,
  { start, pivot, end, velocity }: IOneFootTakeoff | IOneFootRebound,
  depth: number,
  rise: number,
  share: (ratio: number) => number,
  advance?: IAutoMovieVector3,
): IAutoMovieResult<IOneFootRootCourse, IAutoMovieMotionError, null> {
  const bearing: number = pivot - start;
  const pushing: number = end - pivot;
  // These endpoint bounds keep the quintic's vertical derivative Bernstein
  // coefficients in the direction of travel.
  const descent: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    admitHumanNumericRange("incoming descent", -v0.y, {
      kind: "range", minimum: 0, maximum: 2.5 * depth / bearing, unit: "m/s",
    });
  if (!descent.success) return descent;
  const launch: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    admitHumanNumericRange("velocity.y", velocity.y, {
      kind: "range", minimum: 0, maximum: 2.5 * (depth + rise) / pushing, unit: "m/s", open: "minimum",
    });
  if (!launch.success) return launch;
  const mid: IAutoMovieVector3 = advance === undefined ? {
    x: (v0.x + velocity.x) / 2,
    y: 0,
    z: (v0.z + velocity.z) / 2,
  } : { x: 0, y: 0, z: 0 };
  const lowest: IAutoMovieVector3 = {
    ...AutoMovieEngineVector3.addScaled(root, AutoMovieEngineVector3.add(v0, mid), bearing / 2),
    y: root.y - depth,
  };
  const release: IAutoMovieVector3 = {
    ...(advance === undefined
      ? AutoMovieEngineVector3.addScaled(lowest, AutoMovieEngineVector3.add(mid, velocity), pushing / 2)
      : AutoMovieEngineVector3.add(lowest, advance)),
    y: root.y + rise,
  };
  const compress: (t: number) => IAutoMovieVector3 = prepareJumpPath(
    root,
    v0,
    lowest,
    mid,
    bearing,
  );
  const push: (t: number) => IAutoMovieVector3 = prepareJumpPath(
    lowest,
    mid,
    release,
    velocity,
    pushing,
  );
  return { success: true, value: {
    bottom: pivot,
    position: (t: number): IAutoMovieVector3 =>
      t >= pivot ? push(t - pivot) : compress(t - start),
    rock: (t: number): number => t >= pivot ? share((t - pivot) / pushing) : 0,
  } };
}
