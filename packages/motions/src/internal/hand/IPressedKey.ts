import type { AutoMovieHumanDigit } from "@automovie/interface";

import type { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";

/** The digit and measured key frame needed at each stop of a press. */
export interface IPressedKey {
  goal: AutoMovieHumanDigit;
  surface: "tip" | "pad";
  travel: number;
  frame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>;
}
