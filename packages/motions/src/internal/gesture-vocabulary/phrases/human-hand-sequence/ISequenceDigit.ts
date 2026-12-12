import type {
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

import type { IDigit } from "./IDigit";

/** One authored digit of a key, bound to its digit chain. */
export interface ISequenceDigit {
  digit: IDigit;
  authored: IAutoMovieMotionHumanHand.ISequenceDigit;
  axis: string;
}
