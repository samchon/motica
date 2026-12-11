import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { prepareHumanHandTraceElbow } from "../../hand-kinematics/prepareHumanHandTraceElbow";

export interface ITraceProbe {
  elbow?: NonNullable<ReturnType<ReturnType<typeof prepareHumanHandTraceElbow>>["value"]>;
  point: IAutoMovieVector3;
  posture: IAutoMovieMotionHumanPosture;
  sample: IAutoMovieMotionFrameSample;
  local: (point: IAutoMovieVector3) => IAutoMovieVector3;
}
