import type {
  IAutoMoviePhysicalCoupledTargetError,
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
} from "@automovie/interface";
import assert from "node:assert/strict";

/** Read a certified physical test fixture with its measured failure detail. */
export function requirePhysicalSimulationFixture<T, Fallback>(
  result: IAutoMovieResult<
    T,
    IAutoMoviePhysicalCoupledTargetError | IAutoMoviePhysicalSimulationError,
    Fallback
  >,
): T {
  assert(
    result.success,
    result.success ? undefined : result.errors.map((error) => error.reason).join("\n"),
  );
  return result.value;
}
