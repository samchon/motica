import type {
  IAutoMovieMotionHumanContactWindowGround,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { prepareHumanLegReader } from "../limb-swivel/prepareHumanLegReader";

export interface IFlightTakeoffPushFoot {
  /** The level ground the foot stands on and pushes off. */
  support: IAutoMovieMotionHumanContactWindowGround;
  flat: IAutoMovieMotionHumanFoot.IPlacement;
  lift: number;
  read: (posture: IAutoMovieMotionHumanPosture, weight: number) => ReturnType<ReturnType<typeof prepareHumanLegReader>>;
}
