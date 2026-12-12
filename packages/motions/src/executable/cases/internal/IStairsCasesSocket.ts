import type { IAutoMovieMotionHumanFoot } from "@automovie/interface";

/** One displayed stair contact in the flight frame. */
export interface IStairsCasesSocket {
  socket: IAutoMovieMotionHumanFoot.ISocket["socket"];
  y: number;
  z: number;
  gap: number;
}
