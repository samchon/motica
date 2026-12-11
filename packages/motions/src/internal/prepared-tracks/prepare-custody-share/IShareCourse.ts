import type {
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionHumanPreparedProp,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { IHumanFrameReader } from "../../reference-frames/IHumanFrameReader";

export interface IShareCourse {
  track: IAutoMovieMotionHumanPreparedProp;
  input?: IAutoMovieMotionHumanPreparedInput;
  at(t: number, posture: IAutoMovieMotionHumanPosture): ReturnType<IHumanFrameReader["at"]>;
}
