import type { IAutoMovieVector3 } from "@automovie/interface";

import type { ITraceWristReading } from "./ITraceWristReading";

export interface ITraceWrist {
  reading: ITraceWristReading;
  position: IAutoMovieVector3;
  gap: number;
}
