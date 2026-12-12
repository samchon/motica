import type { IAutoMovieVector3 } from "@automovie/interface";

export interface IMeasuredRhythmSpan {
  readonly start: number;
  end: number;
  value: number;
  point: IAutoMovieVector3;
}
