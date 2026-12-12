import type {
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSupportFrame,
} from "@automovie/interface";

/** A walk's named support and its measured motion at entry. */
export interface IHumanWalkCarrier {
  /** Admitted support, also used to carry the played walk. */
  reader: IAutoMovieMotionHumanPropReader;

  /** Opening frame and rates used for entry and boarding. */
  frame: IAutoMovieMotionHumanSupportFrame.IFrame;
}
