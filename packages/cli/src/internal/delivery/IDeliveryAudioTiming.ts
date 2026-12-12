/** An audio track's timing as established by the container. */
export interface IDeliveryAudioTiming {
  /**
   * Media ticks per second, which for audio is the sample rate.
   */
  readonly timescale: number;
  /**
   * Presented media ticks after the edit list and sample table are applied.
   */
  readonly duration: number;
}
