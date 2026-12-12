import type { IAutoMovieMotionHumanPreparedInput } from "@automovie/interface";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";

/** An independent instrument sampled through the prepared input. */
export interface IVoiceInputBinding {
  type: "input";
  input: IAutoMovieMotionHumanPreparedInput;
  frame: IHumanFrameReader["at"];
}
