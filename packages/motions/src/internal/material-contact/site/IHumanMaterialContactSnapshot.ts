import type {
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import type {
  IHumanPerformancePropSnapshot,
} from "./IHumanPerformancePropSnapshot";

export interface IHumanMaterialContactSnapshot {
  /** The public snapshot can carry findings without a prepared site reader. */
  readonly diagnostics?: IAutoMovieMotionHumanPropReader.ISnapshot["diagnostics"];
  frame: IAutoMovieRigidTransform;
  posed: IAutoMovieMotionHumanPropReader.ISnapshot["posed"] | undefined;
  placed: IHumanPerformancePropSnapshot | undefined;
}
