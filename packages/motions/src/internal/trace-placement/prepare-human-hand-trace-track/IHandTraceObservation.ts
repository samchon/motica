import type { IAutoMovieMotionHumanPosture, IAutoMovieRigidTransform } from "@automovie/interface";

/** The course frame and the same lower posture used to resolve it. */
export interface IHandTraceObservation {
  posture: IAutoMovieMotionHumanPosture;
  transform: IAutoMovieRigidTransform;
}
