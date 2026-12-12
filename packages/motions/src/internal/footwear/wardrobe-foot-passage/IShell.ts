import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type { IWardrobeFootWrist } from "./IWardrobeFootWrist";

/** Fixed shell semantics shared by every foot presentation. */
export interface IShell {
  opening: IAutoMovieAffordance;
  wear: IAutoMovieAffordance;
  pull: IAutoMovieAffordance;
  fingerHeight: (
    shoe: IAutoMovieRigidTransform,
    wrist: IAutoMovieMotionHumanHand.IWrist,
    rolled: boolean,
  ) => number;
  wrist: (shoe: IAutoMovieRigidTransform) => IAutoMovieResult<IWardrobeFootWrist, IAutoMovieMotionError, null>;
  clearWrist?: (
    shoe: IAutoMovieRigidTransform,
    support: IAutoMovieMotionHumanPosture,
    wrist: IAutoMovieMotionHumanHand.IWrist,
    groundY: number,
    heel?: "heelLeft" | "heelRight",
  ) => IAutoMovieMotionHumanHand.IWrist;
}
