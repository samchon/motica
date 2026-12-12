import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanWork,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanLimbKey } from "./IHumanLimbKey";
import type { IHumanTrackKeys } from "./IHumanTrackKeys";

/** A limb's track window, strictly increasing goals and optional live-frame constraints. */
export interface IHumanLimbTrackKeys extends IHumanTrackKeys {
  /** The performer's body. */
  body: IAutoMovieMotionHumanBody;

  /** The limb. */
  limb: AutoMovieHumanLimb;

  /** The live input whose frame the goals are in; the world when absent. */
  input?: string;

  /** The keys, their times strictly increasing. */
  keys: readonly IHumanLimbKey[];

  /** Prepare the prescribed position through the fitted keys. */
  position?: (keys: readonly IHumanLimbKey[]) => IAutoMovieMotionHumanPreparedCurve;

  /** Fit a prescribed sampled curve after the world or input-frame keys are admitted. */
  positionResult?: (keys: readonly IHumanLimbKey[]) => IAutoMovieResult<IAutoMovieMotionHumanPreparedCurve, IAutoMovieMotionError, null>;

  /** Retain the fitted hand's clinical angles through playback. */
  wristAngles?: true;

  /**
   * The law's own pace for the hand, metres per second; unbounded when absent.
   */
  pace?: number;

  /** Told of each fit, for a test. */
  work?: (work: IAutoMovieMotionHumanWork) => void;

  /** The command that prepares the track, named in each reported fit. */
  command: string;
}
