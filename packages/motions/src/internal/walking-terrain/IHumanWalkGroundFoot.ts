import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanWalkPrint } from "../walk-footprints/IHumanWalkPrint";

/** One foot's print placement on the walked terrain. */
export interface IHumanWalkGroundFoot {
  /**
   * Fit the foot's sole near a point at a heading.
   *
   * @param near The ankle's unfitted position.
   * @param yaw The print's heading, degrees.
   * @param time The landing second on the walking route.
   * @returns The fitted contact or findings at the requested foothold.
   */
  place(
    near: IAutoMovieVector3,
    yaw: number,
    time: number,
  ): IAutoMovieResult<Omit<IHumanWalkPrint, "side" | "yaw">, IAutoMovieMotionError, null>;
}
