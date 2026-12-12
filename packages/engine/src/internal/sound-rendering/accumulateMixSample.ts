import { overflowsBinary64 } from "../binary64/overflowsBinary64";

/**
 * Add one value to the Float32 mix.
 *
 * A sum that leaves the Float32 range is refused, since the limiter downstream
 * would otherwise read an infinity.
 *
 * @param pcm The interleaved mix.
 * @param at The sample index to add to.
 * @param value The value to add.
 * @throws When the sum overflows the Float32 range.
 */
export function accumulateMixSample(
  pcm: Float32Array<ArrayBufferLike>,
  at: number,
  value: number,
): void {
  pcm[at] += value;
  if (overflowsBinary64(pcm[at]!))
    throw new Error(
      `Production sound generated production mix overflows the Float32 range at index ${at}.`,
    );
}
