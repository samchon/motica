import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanFlight,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { FeetFirstFootSocket } from "./FeetFirstFootSocket";

export interface IMeasuredFeetFirstFlight {
  entry: Omit<IAutoMovieMotionHumanFlight.IWaterEntryPrepared, "hand" | "prepareImmersion"> & {
    foot: "leftFoot" | "rightFoot";
    socket: FeetFirstFootSocket;
  };
  takeoff: IAutoMovieMotionHumanPosture;
  highestGap: number;
  admitPatch(root: IAutoMovieVector3, time: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
  certifyLineup(hips: IAutoMovieVector3, time: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
}
