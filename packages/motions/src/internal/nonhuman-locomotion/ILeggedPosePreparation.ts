import type { IAutoMovieMotionEntityPlan } from "@automovie/interface";

import type { ILeggedRefusal } from "./ILeggedRefusal";

/** The native outcome of fitting a rig to its keyed supports. */
export type ILeggedPosePreparation<Link extends string> =
  | { success: true; value: IAutoMovieMotionEntityPlan<Link> }
  | ILeggedRefusal;
