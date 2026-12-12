import type { IAutoMovieInteractionEvent } from "../cinematics/IAutoMovieInteractionEvent";
import type { IAutoMovieToppling } from "./IAutoMovieToppling";
import type { IAutoMovieConstraintValidation } from "./IAutoMovieConstraintValidation";

/** Support advice, fall events and a nullable topple from detectSupportToppling. */
export interface IAutoMovieSupportResult {
  /** Warning-severity feedback (or an error for bad input). */
  validation: IAutoMovieConstraintValidation;

  /** Fall events on the shot clock: "one calculation, two consumers". */
  events: IAutoMovieInteractionEvent[];

  /** Suggested topple, or `null` when supported. */
  toppling: IAutoMovieToppling | null;
}
