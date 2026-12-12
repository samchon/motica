import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

import type { IHumanFrameSegment } from "./IHumanFrameSegment";

/** What a frame read takes of a person. */
export interface IHumanFramePerson
  extends Pick<
    IAutoMovieMotionHumanSegment.IPerson,
    "performer" | "initial" | "standing" | "ready" | "entered" | "idle"
  > {
  /** The person's placed actions in film order. */
  segments: readonly IHumanFrameSegment[];
}
