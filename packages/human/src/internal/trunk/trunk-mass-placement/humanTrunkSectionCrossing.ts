import { AutoMovieEngineIllinois } from "@automovie/engine";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
  IAutoMovieRootSearch,
} from "@automovie/interface";

import type { ICrossing } from "./ICrossing";

/** Find the section point on one front or back branch at the requested lateral coordinate. */
export function humanTrunkSectionCrossing(
  read: IAutoMovieLoftSectionNative.Reader<AutoMovieVector2Tuple>,
  across: number,
  lower: number,
  upper: number,
  tolerance: number,
): IAutoMovieResult<ICrossing | null, IAutoMovieGeometryError, null> {
  let refusal: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null = null;
  const warnings: IAutoMovieGeometryError[] = [];
  let first: ICrossing | undefined;
  let last: ICrossing | undefined;
  function residual(phase: number): number | null {
    const sample: ReturnType<typeof read> = read(phase);
    if (sample.warnings !== undefined) warnings.push(...sample.warnings);
    if (!sample.success) {
      refusal = { ...sample, warnings };
      return null;
    }
    last = { phase, point: sample.value };
    first ??= last;
    return sample.value[1] - across;
  }
  const root: IAutoMovieRootSearch = AutoMovieEngineIllinois.search(
    residual,
    lower,
    upper,
    tolerance,
    100,
  );
  if (refusal !== null) return refusal;
  if (!root.success) return { success: true, value: null, warnings };
  const crossing: ICrossing = first?.phase === root.value ? first : last!;
  return {
    success: true,
    warnings,
    value: Math.abs(crossing.point[1] - across) <= tolerance ? crossing : null,
  };
}
