import type { IAutoMovieMotionHumanStrike } from "@automovie/interface";

/** A named strike: the command it is a row of and the parameters it fixes. */
export type IStrikeRow =
  | { family: "punch"; params: IAutoMovieMotionHumanStrike.IPunchPreset }
  | { family: "closeStrike"; params: IAutoMovieMotionHumanStrike.ICloseStrikePreset }
  | { family: "footStrike"; params: IAutoMovieMotionHumanStrike.IFootStrikePreset }
  | { family: "kick"; params: IAutoMovieMotionHumanStrike.IKickPreset }
  | { family: "knee"; params: IAutoMovieMotionHumanStrike.IKneePreset };
