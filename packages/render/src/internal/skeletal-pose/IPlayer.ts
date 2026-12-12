import type {
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionSampling,
} from "@automovie/engine";
import type { IAutoMovieMotionSample } from "@automovie/interface";

import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { prepareApplyPose } from "./prepareApplyPose";
import type { prepareDeferredMotionSampler } from "./prepareDeferredMotionSampler";

/**
 * A clip bound to a built model: the prepared sampler, expression joints,
 * gaze, ROM clamp and pose writer, and the last sample written.
 *
 * {@link createPlayer} binds one, {@link setPlayerMotion} swaps its clip,
 * {@link updatePlayer} samples and applies it, and
 * {@link readPlayerExpression} reads the last sampled expression.
 */
export interface IPlayer {
  /** The built model whose bones and expression sinks are posed. */
  readonly target: IAutoMovieRenderModelObject;

  /** The prepared sampler of the clip being played. */
  sampleMotion: ReturnType<typeof prepareDeferredMotionSampler>;

  /** The clip's read position, carried between frame-ordered samples. */
  readonly cursor: AutoMovieEngineMotionSampling.ISegmentCursor;

  /** Adds the joint motions the target binds to expression channels. */
  readonly express: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveExpressionJoints
  >;

  /** Moves the gaze channels onto the eye bones when the target asks. */
  readonly look: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveLookAt>;

  /** The skeleton's ROM clamp, or undefined when poses are applied raw. */
  readonly clamp: ReturnType<typeof AutoMovieEngineKinematics.prepareClampPose> | undefined;

  /** Writes a pose onto the target's bones. */
  readonly place: ReturnType<typeof prepareApplyPose>;

  /** The last sample written, or null before the first update. */
  lastSample: IAutoMovieMotionSample | null;

  /** The seconds of the last update, or null before the first. */
  lastUpdateSeconds: number | null;
}
