import type {
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieMotion,
  IAutoMovieResult,
  IAutoMovieTransform,
} from "@automovie/interface";

/** One skeletal motion whose root reader is prepared on its first use. */
export interface IMotionReading {
  motion: IAutoMovieMotion;
  index: number;
  root?: IAutoMovieResult<
    (t: number) => IAutoMovieTransform | null,
    IAutoMovieAuthoringDiagnostic,
    null
  >;
}
