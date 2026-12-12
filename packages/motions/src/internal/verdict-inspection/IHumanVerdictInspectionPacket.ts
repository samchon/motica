import type {
  IAutoMovieActingRhythmError,
  IAutoMovieConstraintError,
  IAutoMovieInspectionDiagnostics,
  IAutoMovieMotionError,
} from "@automovie/interface";

/** A report's findings and the bounds that were read or excluded. */
export interface IHumanVerdictInspectionPacket
  extends Pick<IAutoMovieInspectionDiagnostics, "findings" | "coverage"> {
  /** Preparation and advisory acting findings for the displayed window. */
  motionDiagnostics?: readonly (IAutoMovieMotionError | IAutoMovieActingRhythmError | IAutoMovieConstraintError)[];
}
