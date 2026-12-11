import type {
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedProp,
} from "@automovie/interface";

import type { IHumanFrameReader } from "../../reference-frames/IHumanFrameReader";

/** A carrier course expressed in one frame throughout its prepared track. */
export interface IPushCourse {
  input?: IAutoMovieMotionHumanPreparedInput;
  track: IAutoMovieMotionHumanPreparedProp;
  times: readonly number[];
  at: IHumanFrameReader["at"];
}
