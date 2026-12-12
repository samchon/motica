import type { IAutoMovieScheduleLaws } from "../motion/IAutoMovieScheduleLaws";
import type { IAutoMovieScheduleSite } from "../motion/IAutoMovieScheduleSite";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A production callback failed at its authored schedule site. */
export interface IAutoMovieScheduleCallbackError
  extends IAutoMovieErrorBase<"schedule", "callback"> {
  readonly axis: Exclude<keyof IAutoMovieScheduleLaws, "cues">;
  readonly site: IAutoMovieScheduleSite;
}
