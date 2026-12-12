import type {
  IAutoMovieResult,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionSplitBandTrace,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { createConstructionSplitBandBuild } from "./createConstructionSplitBandBuild";
import { createConstructionSplitBandRefine } from "./createConstructionSplitBandRefine";

export function createConstructionSplitBand(
  input: IAutoMovieConstructionSplitBand.IInput,
  trace?: IAutoMovieConstructionSplitBandTrace.Sink,
): IAutoMovieResult<IAutoMovieConstructionSplitBand.IBand, IAutoMovieGeometryError, null> {
  const refined: ReturnType<typeof createConstructionSplitBandRefine> =
    createConstructionSplitBandRefine(input);
  if (!refined.success) return refined;
  const factor: number = refined.value;
  const built: IAutoMovieResult<IAutoMovieConstructionSplitBand.IBand, IAutoMovieGeometryError, null> = createConstructionSplitBandBuild(
    factor === 1 ? input : { ...input, count: factor * input.count },
    trace,
  );
  const made: typeof built = refined.warnings === undefined
    ? built
    : { ...built, warnings: [...refined.warnings, ...(built.warnings ?? [])] };
  if (!made.success || factor === 1) return made;
  const value: IAutoMovieConstructionSplitBand.IBand = made.value;
  /** Keep every `factor`-th strip column, the mesh's own columns. */
  function every<T>(list: T[]): T[] {
    return list.filter((_: T, j: number): boolean => j % factor === 0);
  }
  return {
    ...made,
    value: {
      ...value,
      hostPhases: every(value.hostPhases),
      loop: every(value.loop),
      childPhases: every(value.childPhases),
    },
  };
}
