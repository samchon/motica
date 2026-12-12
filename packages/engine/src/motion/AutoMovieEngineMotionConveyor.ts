import type { IAutoMovieMotionConveyor } from "@automovie/interface";

import { conveyorPrepare } from "../internal/motion-conveyor/conveyorPrepare";

/** Carry links along a closed conveyor path. */
export namespace AutoMovieEngineMotionConveyor {
  /**
   * Prepare a band whose links share the same signed travel.
   *
   * Cumulative segment lengths support one binary search per read, or one
   * per read of many ascending stations. Exact corners take the outgoing
   * tangent. Level links keep the frame's axes,
   * as escalator treads do on the incline (EN 115-1).
   */
  export function prepare(
    props: IAutoMovieMotionConveyor.IProps,
  ): IAutoMovieMotionConveyor.IResult {
    return conveyorPrepare(props);
  }
}
