import type {
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanPreparedContact,
} from "@automovie/interface";

/** One relative support resolved against the action clock and body. */
export interface IHumanKeyedSelfSupport {
  index: number;
  start: number;
  end: number;
  limb: AutoMovieHumanLimb;
  on: AutoMovieHumanoidBone;
  owner?: AutoMovieHumanLimb;
  target: IAutoMovieMotionHumanBodyFitTypes.ITarget;
  window?: IAutoMovieMotionHumanPreparedContact;
}
