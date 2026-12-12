import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

/** A finding and its summary, indexed by their encoded frame bounds. */
export interface IProjectedMotionInterval {
  finding: IAutoMovieInspectionDiagnostics.IFinding;
  summary: IAutoMovieInspectionDiagnostics.IFinding;
  firstFrame: number;
  endFrame: number;
  witnessFrame: number | undefined;
}
