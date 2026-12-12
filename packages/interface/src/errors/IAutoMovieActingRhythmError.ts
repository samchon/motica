import type { IAutoMovieInspectionDiagnostics } from "../render/IAutoMovieInspectionDiagnostics";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** An acting continuity finding over an observed span of the film. */
export interface IAutoMovieActingRhythmError
  extends IAutoMovieErrorBase<"rhythm", "stop-start" | "frozen-hold" | "facing-drift"> {
  /** Start and end on the film clock in seconds. */
  readonly span: IAutoMovieInspectionDiagnostics.IInterval;
}
