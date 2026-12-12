import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/** A cart grip resolved on the cart as the approach begins. */
export interface ICartHandle {
  side: AutoMovieHumanSide;
  target: IAutoMovieMotionFrameTargetSite;
  frame: IAutoMovieRigidTransform;
}
