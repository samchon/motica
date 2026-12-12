import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";

/** A frame observation or the findings that prevented it at a film second. */
export type HumanFrameAtResult = (film: number, input?: HumanPostureAt) =>
  IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;
