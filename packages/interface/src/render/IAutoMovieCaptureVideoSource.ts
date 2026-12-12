/**
 * What a capture of a video file records about the file. It holds the path, the
 * cut-detection threshold and every cut with its score.
 *
 * The capture request parser admits the threshold on the 0 to 100 scdet scale;
 * the report reader requires cut seconds and scores. The source path is
 * descriptive text, not a file handle or permission to read it.
 */
export interface IAutoMovieCaptureVideoSource {
  /** Path of the video file. */
  file: string;

  /** `scdet` score at which a frame started a new scene. */
  threshold: number;

  /** Every detected cut: the second its new scene starts and its score. */
  cuts: IAutoMovieCaptureVideoSource.ICut[];

  /**
   * Exact evidence from the selected picture extraction when the host supplied
   * it.
   */
  presentation?: IAutoMovieCaptureVideoSource.IPresentation;
}

/** Presentation times, frames and scene cuts of a captured video. */
export namespace IAutoMovieCaptureVideoSource {
  /**
   * Exact decoder observations or the reason the host could supply only
   * estimated times.
   */
  export type IPresentation = IDecodedPresentation | IUnavailablePresentation;

  /** Presentation ticks from the stream and extraction that produced the stills. */
  export interface IDecodedPresentation {
    /** The extraction confirmed the stream and every requested frame clock. */
    readonly success: true;

    /**
     * SHA-256 of the encoded input bytes, lowercase hexadecimal.
     *
     * @pattern ^[0-9a-f]{64}$
     */
    readonly fileSha256: string;

    /** Absolute stream index in the first FFmpeg input. */
    readonly streamIndex: number;

    /** Positive integer numerator and denominator, in seconds per tick. */
    readonly timeBase: readonly [number, number];

    /** Selected pictures in decoded order, before any resizing or stamping. */
    readonly frames: readonly IFrame[];
  }

  /** Why the current capture can supply only its estimated sampling clock. */
  export interface IUnavailablePresentation {
    /** The extraction did not supply a complete exact clock. */
    readonly success: false;

    /** The first refused stream or frame-clock condition. */
    readonly reason: string;
  }

  /** One observed presentation timestamp. */
  export interface IFrame {
    /** Zero-based decoded frame index on the identified stream. */
    readonly frame: number;

    /** Signed presentation ticks in the parent record's time base. */
    readonly ticks: number;
  }

  /** One scene cut FFmpeg's scene detection found in the video. */
  export interface ICut {
    /** Video-local second of the first frame after the detected cut. */
    seconds: number;
    /**
     * FFmpeg scdet change score on its 0 to 100 scale.
     *
     * @minimum 0
     * @maximum 100
     */
    score: number;
  }
}
