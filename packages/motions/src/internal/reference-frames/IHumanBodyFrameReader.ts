import type { AutoMovieEngineMotionFrame } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import type { HumanPostureAt } from "./HumanPostureAt";

/** Resolve a named feature against this performer's rig. */
export interface IHumanBodyFrameReader extends AutoMovieEngineMotionFrame.IReader<HumanPostureAt> {
  type: "body";
  body: IAutoMovieMotionHumanBody;
}
