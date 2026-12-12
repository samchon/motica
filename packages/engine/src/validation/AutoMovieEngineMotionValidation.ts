import type {
  IAutoMovieClip,
  IAutoMovieClipShapeFault,
  IAutoMovieClipTrackShapeFaults,
  IAutoMovieConstraintViolation,
  IAutoMovieDiagnostic,
  IAutoMovieShotContract,
  IAutoMovieValidateContinuity,
  IAutoMovieValidateFormationSlotMotions,
  IAutoMovieValidateMotion,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";

import { clipTrackShapeFaults as internalClipTrackShapeFaults } from "../internal/motion-validation/clipTrackShapeFaults";
import { validateClipArtifact as internalValidateClipArtifact } from "../internal/motion-validation/validateClipArtifact";
import { validateContinuity as internalValidateContinuity } from "../internal/motion-validation/validateContinuity";
import { validateFormationSlotMotions } from "../internal/motion-validation/validateFormationSlotMotions";
import { validateHonorableChannel } from "../internal/motion-validation/validateHonorableChannel";
import { validateMotion as internalValidateMotion } from "../internal/motion-validation/validateMotion";

/** Validate motions, clips, continuity and formation slot motions. */
export namespace AutoMovieEngineMotionValidation {
  /**
   * Admit the motion's skeleton, positive duration, ordered in-range times,
   * bezier controls, frame pose/expression and adjacent-axis speed.
   */
  export function validateMotion(
    props: IAutoMovieValidateMotion.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateMotion(props);
  }

  /**
   * Compare every prior-end actor to the incoming opening for missing presence,
   * Euclidean drift, facing angle and persistent mount changes.
   */
  export function validateContinuity(
    props: IAutoMovieValidateContinuity.IProps,
  ): IAutoMovieConstraintValidation {
    return internalValidateContinuity(props);
  }

  /**
   * Admit clip duration, track uniqueness, channel addressing and shared
   * sampler track-shape faults.
   */
  export function validateClipArtifact(
    clip: IAutoMovieClip,
    path: string,
    violations: IAutoMovieConstraintViolation[],
    channelGate = validateHonorableChannel,
  ): void {
    internalValidateClipArtifact(clip, path, violations, channelGate);
  }

  /** Accumulate ordered keyframe-clock, finite-value and stride faults. */
  export function clipTrackShapeFaults(
    track: IAutoMovieClipTrackShapeFaults.ITrack,
    duration: number,
  ): IAutoMovieClipShapeFault[] {
    return internalClipTrackShapeFaults(track, duration);
  }

  /**
   * Check sparse motion cues for members of participating compiled formations.
   *
   * Each cue lists one or more unique, nonnegative safe integer slot ordinals
   * below the formation count. Promoted slots use their actor's motion channel.
   * A malformed list produces one diagnostic at its slots path alongside any
   * independent findings for the cue.
   */
  export function validateAutoMovieFormationSlotMotions(
    contract: Pick<
      IAutoMovieShotContract,
      "id" | "participants" | "durationSeconds"
    >,
    value: IAutoMovieValidateFormationSlotMotions.IValue,
  ): IAutoMovieDiagnostic[] {
    return validateFormationSlotMotions(contract, value);
  }
}
