import type { IAutoMovieMotionTake } from "@automovie/interface";

import type { IAutoMovieCliMotionTakeSource } from "../../motionTake/IAutoMovieCliMotionTakeSource";
import type { IResolvedMotionTakeCut } from "./IResolvedMotionTakeCut";

/** Verified source and cut references before allocating the motion runtime. */
export interface IPreparedMotionTake {
  /** Canonical production root. */
  root: string;
  /** Reconstructed artifact values to publish after replay admission. */
  take: IAutoMovieMotionTake;
  /** Current authored source. */
  recipe: IAutoMovieCliMotionTakeSource;
  /** Current admitted cut and anchor. */
  cut: IResolvedMotionTakeCut;
  /** Original source if the current take is a branch. */
  parent?: IAutoMovieCliMotionTakeSource;
  /** Original cut and anchor if the current take is a branch. */
  parentCut?: IResolvedMotionTakeCut;
}
