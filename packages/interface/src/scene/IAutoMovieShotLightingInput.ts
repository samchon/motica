import type { IAutoMovieClip } from "../core/IAutoMovieClip";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieLight } from "./IAutoMovieLight";

/**
 * What {@link resolveShotLighting} evaluates: the staged lights and the clips
 * changing them.
 */
export interface IAutoMovieShotLightingInput {
  /** The scene's staged lights, in staging order. */
  lights: readonly IAutoMovieLight[];

  /** The shot's light-motion clips (`IAutoMovieShot.lightMotions`). */
  clips: readonly IAutoMovieClip[];

  /** The instant to evaluate, in shot-local seconds. */
  seconds: number;
}

export namespace IAutoMovieShotLightingInput {
  /**
   * The sampled lights in staging order. Failure retains the lights after
   * independently usable animation writes and reports the refused inputs.
   */
  export type IResult = IAutoMovieResult<IAutoMovieLight[], IAutoMovieConstraintError>;
}
