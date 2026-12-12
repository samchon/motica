import type { IAutoMovieMotionFrameTarget } from "@automovie/interface";

import type { AutoMovieMotionHumanFingerActs } from "../../handling/AutoMovieMotionHumanFingerActs";

/** The four named instants for one tap. */
export interface IStroke extends Omit<AutoMovieMotionHumanFingerActs.IThumbTap, "key"> {
  key: IAutoMovieMotionFrameTarget;
  approaching: string;
  landed: string;
  released: string;
  lifted: string;
}
