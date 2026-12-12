import type {
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedProp,
} from "@automovie/interface";

import type { IHumanFrameReader } from "../../reference-frames/IHumanFrameReader";

/** A carrier course expressed in one frame throughout its prepared track. */
export interface IPushCourse {
  input?: IAutoMovieMotionHumanPreparedInput;
  track: IAutoMovieMotionHumanPreparedProp;
  times: readonly number[];
  /** Lower posture already used to express the entry relative to the root. */
  opening?: IAutoMovieMotionHumanPosture;
  at(t: number, posture?: IAutoMovieMotionHumanPosture): ReturnType<IHumanFrameReader["at"]>;
}
