import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieViewAxis,
  IAutoMovieViewJointedPath,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineViewJointedPath } from "../../../geometry/AutoMovieEngineViewJointedPath";

/**
 * Each segment's straight run on a jointed axis.
 *
 * A point at distance `x` along segment `i` lies at station `start + (x -
 * from)`.
 */
export function runs(
  centres: readonly AutoMovieVector3Tuple[],
  halves: readonly number[],
): IAutoMovieResult<IAutoMovieViewAxis.IRun[], IAutoMovieGeometryError, null> {
  const path: IAutoMovieResult<IAutoMovieViewJointedPath.IPath, IAutoMovieGeometryError, null> =
    AutoMovieEngineViewJointedPath.prepare(centres, halves);
  if (!path.success) return path;
  const { lengths, turns }: IAutoMovieViewJointedPath.IPath = path.value;
  const value: IAutoMovieViewAxis.IRun[] = lengths.map(
    (length: number, i: number): IAutoMovieViewAxis.IRun => {
      const before: number = i >= 1 ? turns[i - 1]!.setback : 0;
      const after: number = i < turns.length ? turns[i]!.setback : 0;
      const start: number =
        i === 0 ? 0 : turns[i - 1]!.start + 2 * turns[i - 1]!.half;
      return {
        from: before,
        to: length - after,
        start,
        end: start + length - before - after,
      };
    },
  );
  return { success: true, value };
}
