import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanLeanInto,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * A displayed wrist can read its action second. A linear wrist additionally
 * declares a posture-independent world translation and its borrowed inputs.
 */
export interface ILeanIntoProps extends IAutoMovieMotionHumanLeanInto.IProps {
  /** Observe a live reach refusal when a borrowed wrist moves after admission. */
  notice(finding: IAutoMovieMotionError): void;
  /** Performer and film origin of the operation, for located reach findings. */
  subject?: string;
  offset?: number;
  linearWrist?: {
    readonly origin: IAutoMovieVector3;
    readonly travel: number | undefined;
  };
}
