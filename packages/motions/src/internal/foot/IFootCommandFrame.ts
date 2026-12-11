import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/** The entry support and the evaluator input that reads it when it can move. */
export interface IFootCommandFrame {
  support: IAutoMovieMotionHumanContactWindow.ISupport;
  input?: IAutoMovieMotionHumanPreparedInput;
  opening?: IAutoMovieRigidTransform;
  at?(t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;
}
