import type { IAutoMovieProductionAcousticResponse } from "./IAutoMovieProductionAcousticResponse";

/** Interleaved PCM and a room-path response for deterministic mixing. */
export namespace IAutoMovieApplyInteriorAcousticResponse {
  /**
   * Apply an available declared room-path response to interleaved PCM. A
   * refused response returns the dry PCM and its original findings.
   *
   * The same-room path may extend the output by delayed taps (20 ms spacing, at
   * most 32 taps and a 2-second tail). It does not limit peaks, so the delayed
   * sums can overflow Float32.
   */
  export interface IProps {
    /**
     * Borrowed interleaved PCM amplitudes in frame-major channel order. Must be
     * nonempty and divisible by channels; amplitudes are not restricted to
     * [-1,1] and the input buffer is never modified.
     */
    samples: Float32Array<ArrayBufferLike>;
    /**
     * Positive integer channel count per sample frame. Each delay preserves
     * channel positions without cross-channel mixing.
     *
     * @exclusiveMinimum 0
     */
    channels: number;
    /**
     * Positive sample frames per second, used to round the 20 ms tap spacing;
     * it is independent of the film frame rate.
     *
     * @exclusiveMinimum 0
     */
    sampleRate: number;
    /**
     * Borrowed room-path receipt. Required numeric fields of available
     * responses depend on the path and are checked by the response mixer.
     */
    response: IAutoMovieProductionAcousticResponse;
  }
}
