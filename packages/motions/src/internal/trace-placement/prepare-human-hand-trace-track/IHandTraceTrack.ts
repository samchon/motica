import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanReach,
  IAutoMoviePose,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHeld } from "../../trace/IHeld";
import type { IHandTraceObservation } from "./IHandTraceObservation";

export interface IHandTraceTrack {
  side: AutoMovieHumanSide;
  surface: IAutoMovieMotionHumanHand.Surface;
  elbow?: IAutoMovieMotionHumanReach.IElbow;
  held: IHeld;
  input: string;
  stops: readonly number[];
  beats?: readonly number[];
  touch: number;
  point: (time: number) => IAutoMovieVector3;
  observe: (time: number) => IAutoMovieResult<IHandTraceObservation, IAutoMovieMotionError, null>;
  pose: (time: number, posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose;
}
