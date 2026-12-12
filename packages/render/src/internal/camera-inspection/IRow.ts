import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

/**
 * A coverage row's identity before its outcome.
 */
export type IRow = Pick<
  IAutoMovieInspectionDiagnostics.ICoverage,
  "check" | "key" | "required"
>;
