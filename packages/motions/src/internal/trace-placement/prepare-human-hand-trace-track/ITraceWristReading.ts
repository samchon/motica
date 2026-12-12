import type { IAutoMovieVector3 } from "@automovie/interface";

import type { ITraceProbe } from "./ITraceProbe";

/** The laid hand point with its fitted elbow when the course specifies one. */
export interface ITraceWristReading extends IAutoMovieVector3 {
  trial?: NonNullable<ReturnType<NonNullable<ITraceProbe["elbow"]>["fit"]>["value"]>;
}
