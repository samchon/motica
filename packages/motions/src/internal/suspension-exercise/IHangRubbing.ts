import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/**
 * A hold whose friction lets it rub along its rail.
 */
export interface IHangRubbing {
  /** The second its stance takes it. */
  time: number;

  /** Its support part. */
  part: IAutoMovieMotionHumanSupport.Part;

  /** The bone it bears through; none for the pelvis. */
  bone: number | undefined;

  /** Its friction coefficient. */
  friction: number;

  /** Its place's world frame at an action second. */
  frame: (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;

  /** The parameter axis it is refused on. */
  axis: string;
}
