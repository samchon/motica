import type {
  AutoMovieGripKind,
  AutoMovieHumanSide,
  IAutoMovieMotionHumanGrip,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/**
 * A prop held from the film's start: the prop, the hand, the closed digits
 * and the prop's frame in the hand's grip frame.
 */
export interface IHeld {
  prop: string;
  side: AutoMovieHumanSide;
  site: string;
  grip: AutoMovieGripKind;
  axialRoll: boolean;
  fingers: IAutoMovieMotionHumanGrip.ICloseResult["joints"];
  /** Local solids for the two-arm carrying stance. */
  shapes: readonly IAutoMoviePhysicalShape[];
  offset: IAutoMovieRigidTransform;
}
