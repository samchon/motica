import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";
import type { IHumanFrameReader } from "./IHumanFrameReader";

/** A frame reader that also places and samples the frame at a time. */
export interface IPreparedHumanFrameReader extends IHumanFrameReader {
  pose: (t: number, input?: HumanPostureAt) => IAutoMovieRigidTransform;
  at: (t: number, input?: HumanPostureAt) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;
  sample: (t: number, input?: HumanPostureAt) => IAutoMovieResult<IAutoMovieMotionFrameSample, IAutoMovieMotionError, null>;
}
