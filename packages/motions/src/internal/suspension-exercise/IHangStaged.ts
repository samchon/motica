import type {
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/**
 * A hold's place, staged under its own name and read by the frame owner, so a
 * rung, a rail, a branch (an affordance) or a point offset from one is aimed at
 * like a named contact point; its outward normal is +Y.
 */
export interface IHangStaged {
  /** The entity that owns the hold's site. */
  subject: string;

  /** The opaque name the hold's contact names its point by. */
  name: string;

  /** The hold's target: the site, or a frame offset from it. */
  target: IAutoMovieMotionHumanBase.IHoldTarget;

  /** The place's world frame at an action second. */
  frame: (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;
}
