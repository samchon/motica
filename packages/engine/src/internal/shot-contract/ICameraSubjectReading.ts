import type {
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieResult,
  IAutoMovieSubjectBox,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { INodeReading } from "./INodeReading";
import type { SampleObjects } from "./SampleObjects";

/**
 * One camera subject's shared object channel dependencies and box sampler.
 */
export interface ICameraSubjectReading {
  nodes: readonly INodeReading[];
  sample(
    t: number,
    sampleObjects?: SampleObjects,
  ): IAutoMovieResult<
    IAutoMovieSubjectBox,
    IAutoMovieAuthoringDiagnostic,
    IAutoMovieVector3 | null
  >;
}
