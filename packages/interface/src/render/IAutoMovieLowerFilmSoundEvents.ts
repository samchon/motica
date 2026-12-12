import type { IAutoMovieCompiledShotSource } from "../production/IAutoMovieCompiledShotSource";
import type { IAutoMoviePlaybackEntry } from "../production/IAutoMoviePlaybackEntry";
import type { IAutoMovieShotContract } from "../production/IAutoMovieShotContract";
import type { IAutoMovieSoundPropagationProfile } from "../production/IAutoMovieSoundPropagationProfile";

/**
 * Inputs of lowering the sound events a film's played shots realize onto the
 * film's frame grid.
 *
 * Engine's `AutoMovieEngineSound.lowerFilmSoundEvents` reads every shot an
 * entry plays once. Each realized event sample and each recorded footfall of
 * that shot is sampled at its shot-local second, with the shot camera as the
 * listener, and lowered at every entry that plays that second: the event
 * sounds on the frame nearest its output second, and an event outside the
 * frames the entry occupies is omitted. The result is the film's `events`
 * and the propagation profile they were derived with, ready for render's
 * `mixFilmSound`.
 */
export namespace IAutoMovieLowerFilmSoundEvents {
  /** A film's clock, its played entries and the shots they play. */
  export interface IProps {
    /**
     * The film's name, which namespaces every event's synthesis seed, so two
     * films playing the same shot do not share their noise.
     */
    film: string;

    /** The film's frames per second; a frame `f` shows the second `f / fps`. */
    fps: number;

    /** The film's nonnegative safe-integer frame count and exclusive end. */
    totalFrames: number;

    /**
     * The played entries on the film's output clock, such as a playback
     * timeline's `entries`.
     */
    entries: readonly IAutoMoviePlaybackEntry[];

    /** Every shot an entry plays, by shot id. */
    shots: ReadonlyMap<string, IShot>;

    /**
     * The direct-path propagation every event is derived with; absent, no
     * event carries `propagation`.
     */
    propagationProfile?: IAutoMovieSoundPropagationProfile | undefined;
  }

  /** One shot's declared events and its compiled source. */
  export interface IShot {
    /** The shot's contract, whose events name each sample's kind and subjects. */
    contract: Pick<IAutoMovieShotContract, "events">;

    /**
     * The compiled shot: its event samples, footfalls, camera, scene and
     * motions.
     */
    compiled: IAutoMovieCompiledShotSource;
  }
}
