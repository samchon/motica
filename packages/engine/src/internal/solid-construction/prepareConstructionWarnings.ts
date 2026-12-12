import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Report each observation at its original step, even when a later step rolls back. */
export function prepareConstructionWarnings(
  node: string,
  contract: string,
  report: (
    name: string,
    premise: string,
    detail: string,
    findings?: readonly IAutoMovieGeometryError[],
  ) => void,
): (result: IAutoMovieResult<unknown, IAutoMovieGeometryError> | null | undefined) => void {
  return (result: IAutoMovieResult<unknown, IAutoMovieGeometryError> | null | undefined): void => {
    if (result?.warnings !== undefined)
      for (const warning of result.warnings)
        report(node, contract, warning.reason, [warning]);
  };
}
