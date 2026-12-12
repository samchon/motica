import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

import { planAudioPlayback } from "../internal/playback/planAudioPlayback";
import { playAudioCues } from "../internal/playback/playAudioCues";
import type { IAutoMovieViewerAudioCue } from "./IAutoMovieViewerAudioCue";

/** Owns the Viewer audio planning and Web Audio playback operations. */
export namespace AutoMovieViewerAudio {
  /** Inputs for planning the cue starts audible from a film instant. */
  export interface IPlanPlaybackRequest {
    /** The film's audio cues. */
    cues: readonly IAutoMovieViewerAudioCue[];
    /** Film second playback begins at. */
    seconds: number;
    /**
     * Positive film seconds per wall second.
     *
     * @exclusiveMinimum 0
     */
    rate: number;
    /** Decoded source lengths in seconds, keyed by asset id. */
    lengths: Readonly<Record<string, number>>;
  }

  /** Inputs for starting the cues that sound from a film instant. */
  export interface IPlayCuesRequest {
    /** Web Audio context that owns playback nodes. */
    context: BaseAudioContext;
    /** Decoded buffers keyed by asset id. */
    decoded: Readonly<Record<string, AudioBuffer>>;
    /** The film's audio cues. */
    cues: readonly IAutoMovieViewerAudioCue[];
    /** Film second playback begins at. */
    seconds: number;
    /** Film seconds per wall second. */
    rate: number;
  }

  /** One source start in the playback plan. */
  export interface IStart {
    /** Source id. */
    asset: string;
    /** Wall seconds from now until it starts. */
    delay: number;
    /** Source seconds it starts from. */
    offset: number;
    /** Wall seconds it sounds. */
    duration: number;
    /** Linear gain. */
    gain: number;
    /**
     * Equal-power pan in [-1, 1].
     *
     * @minimum -1
     * @maximum 1
     */
    pan: number;
    /** Source seconds per wall second. */
    playbackRate: number;
  }

  /** Stops and disconnects each started source at most once. */
  export type Stop = () => void;

  /**
   * Plan source starts in cue order.
   *
   * Omit ended cues and delay later cues. Include each cue's rate in its
   * source offset and playback rate.
   *
   * @param request Cues, film instant, transport rate and source lengths.
   * @returns One start per available sounding cue, in cue order, with a
   *   finding for each missing asset. Failure has no value if no cue can play.
   * @throws {Error} When the transport rate is not positive.
   */
  export function planPlayback(
    request: AutoMovieViewerAudio.IPlanPlaybackRequest,
  ): IAutoMovieResult<IStart[], IAutoMovieConstraintError, IStart[] | null> {
    return planAudioPlayback(request);
  }

  /**
   * Start the planned cues through Web Audio.
   *
   * The returned operation stops and disconnects each started source once.
   *
   * @param request Context, decoded buffers, cues, film instant and rate.
   * @returns The operation that stops the started sources and any authored
   *   findings. If failure left no source to play, the value is null.
   * @throws {Error} When the transport rate is not positive or Web Audio fails.
   */
  export function playCues(
    request: AutoMovieViewerAudio.IPlayCuesRequest,
  ): IAutoMovieResult<Stop, IAutoMovieConstraintError, Stop | null> {
    return playAudioCues(request);
  }
}
