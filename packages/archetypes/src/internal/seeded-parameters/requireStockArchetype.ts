import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";

/** Resolve a stock recipe whose fixed inputs belong to the package. */
export function requireStockArchetype<Value, Finding extends IAutoMovieError, Fallback>(
  result: IAutoMovieResult<Value, Finding, Fallback>,
): Value {
  if (!result.success)
    throw new AggregateError(
      result.errors,
      result.errors.map((error) => `${error.path}: ${error.reason}`).join("\n"),
    );
  return result.value;
}
