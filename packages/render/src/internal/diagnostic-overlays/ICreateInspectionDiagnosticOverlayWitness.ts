import type { IAutoMovieVector3 } from "@automovie/interface";

/** A diagnostic witness point and its colour. */
export interface ICreateInspectionDiagnosticOverlayWitness {
  point: IAutoMovieVector3;
  color: number;
  warning?: true;
  fill?: true;
}
