/**
 * Refuse an empty source, which has nothing to mix or measure.
 *
 * @param samples The source's PCM.
 * @param source The source's name in the refusal.
 * @throws When the source has no sample.
 */
export function assertProductionPcm(
  samples: Float32Array<ArrayBufferLike>,
  source: string,
): void {
  if (samples.length === 0)
    throw new Error(`Production sound ${source} supplied empty PCM.`);
}
