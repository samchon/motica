import type { IAutoMovieMotionHumanVerdicts } from "@automovie/interface";

import type { IMeasuredRhythmSpan } from "./IMeasuredRhythmSpan";

export interface IMeasuredFocusSpan extends IMeasuredRhythmSpan {
  readonly focus: IAutoMovieMotionHumanVerdicts.IActingFocus;
}
