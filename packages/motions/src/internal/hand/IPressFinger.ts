import type {
  AutoMovieHumanDigit,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { IClearance } from "./IClearance";

/** A finger a press shapes: its angles flat and its angles and tip in a shape. */
export interface IPressFinger {
  digit: IAutoMovieMotionHumanGrip.Digit;
  goal: AutoMovieHumanDigit;
  flat: IAutoMovieMotionHumanPosture["joints"];
  shapes: readonly Omit<IClearance, "height">[];
}
