import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * The opening a crown passes under and the motion that passes it.
 */
export interface IPrepareHumanClearanceCrownOpeningProps {
  /** The body whose crown is read. */
  body: IAutoMovieMotionHumanBody;

  /** A point of the opening's plane, world metres. */
  position: IAutoMovieVector3;

  /** The opening's outward horizontal normal. */
  out: IAutoMovieVector3;

  /** The opening's top, world metres. */
  top: number;

  /** How far past the plane, metres, the crown no longer passes under it. */
  outside: number;

  /** The action's end, seconds. */
  end: number;

  /** The number of intervals the action is sampled in. */
  samples: number;

  /** The seconds each duck eases in and out over. */
  lead: number;

  /** The action's posture at a second. */
  read: IAutoMovieMotionHumanActionPlan.Read;

  /** A posture bowed by a share of its bowing joints' flexion. */
  bow: (
    posture: IAutoMovieMotionHumanPosture,
  ) => (ratio: number) => IAutoMovieMotionHumanPosture;

  /** Refuse a sample even a whole bow leaves over the top by `excess`. */
  refuse: (t: number, excess: number) => IAutoMovieResult.IFailure<null, IAutoMovieMotionError>;
}
