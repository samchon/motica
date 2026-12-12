import type { IAutoMovieProductionAudioProcessingMono } from "./IAutoMovieProductionAudioProcessingMono";
import type { IAutoMovieProductionAudioProcessingStereo } from "./IAutoMovieProductionAudioProcessingStereo";

/**
 * The deterministic conversion `AutoMovieIngestAudio.decodeAsset` applied to
 * turn a WAVE source into mono mixer input. A render plan checks it against the
 * source format it claims.
 */
export type IAutoMovieProductionAudioProcessing =
  | IAutoMovieProductionAudioProcessingMono
  | IAutoMovieProductionAudioProcessingStereo;

/** The output every audio processing variant shares. */
export namespace IAutoMovieProductionAudioProcessing {
  /** The mixer-facing output every processing variant shares. */
  export interface IOutput {
    /** Mixer-facing channel count; the decoder always folds to mono. */
    outputChannels: 1;

    /**
     * Positive safe-integer output samples per second, validated by the ingest
     * decoder from the caller's request.
     *
     * @exclusiveMinimum 0
     */
    outputSampleRate: number;
  }
}
