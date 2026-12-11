import type {
  IAutoMovieMotionHumanLeanInto,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * A displayed wrist can read its action second. A linear wrist additionally
 * declares a posture-independent world translation and its borrowed inputs.
 */
export interface ILeanIntoProps extends IAutoMovieMotionHumanLeanInto.IProps {
  linearWrist?: {
    readonly origin: IAutoMovieVector3;
    readonly travel: number | undefined;
  };
}
