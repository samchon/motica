import type { IAutoMovieMotionError } from "@automovie/interface";

import type { ITraceCourseMiss } from "./ITraceCourseMiss";

export interface ITraceMiss {
  time: number;
  gap: number;
  bound: number;
  elbowProblem?: string | readonly IAutoMovieMotionError[];
  course?: ITraceCourseMiss;
}
