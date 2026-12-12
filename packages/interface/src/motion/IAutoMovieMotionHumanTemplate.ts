import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionHumanActionContext } from "./IAutoMovieMotionHumanActionContext";
import type { IAutoMovieMotionHumanPrepared } from "./IAutoMovieMotionHumanPrepared";

/**
 * An action template: one function, declared on its public owner, that prepares
 * a motion once from a bound context and its parameters.
 *
 * It combines commands and computes nothing. Its result is data, so nothing is
 * prepared again while the motion plays. A chain is handed the function itself
 * where it plays it (`IAutoMovieMotionHumanPlaying`).
 *
 * Modeled on ozz-animation `744eb9d`, `runtime/animation.h` (the motion as
 * data) and `runtime/sampling_job.h` (one job that samples it).
 *
 * See the authored action in `AutoMovieMotionHumanAuthoring` in
 * `@automovie/motions` for phase, base and part composition.
 *
 * @template P The template's parameters.
 * @param context The occurrence, with the parameters bound.
 * @returns The prepared motion or the motion and findings from its attempt.
 */
export type IAutoMovieMotionHumanTemplate<P extends object = object> = (
  context: IAutoMovieMotionHumanActionContext<P>,
) => IAutoMovieMotionHumanPrepared | IAutoMovieResult<
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrepared | null
>;
