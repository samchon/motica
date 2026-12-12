import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

/** A fitted limb's sole goal at a second: its target and attitude. */
export interface ILeggedFittedArticulationGoal {
  target: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
  /** Whether the sole is bearing at that attitude at this second. */
  planted?: boolean;
}
