import type { IAutoMovieDeliveryContentAudit } from "@automovie/interface";

import { compareDeliveryTimestamps } from "./compareDeliveryTimestamps";
import { deliveryTimestampDenominator } from "./deliveryTimestampDenominator";
import { deliveryTimestampNumerator } from "./deliveryTimestampNumerator";

/**
 * Checks the native video endpoint or the two nearest audio sample boundaries.
 */
export function deliveryMatchesEnd(
  media: IAutoMovieDeliveryContentAudit.Media,
  stream: IAutoMovieDeliveryContentAudit.IDecodedStream,
  filmEnd: IAutoMovieDeliveryContentAudit.ITimestamp,
): boolean {
  if (media === "video")
    return compareDeliveryTimestamps(stream.end, filmEnd) === 0;
  const { sampleRate } = stream;
  if (sampleRate === undefined || sampleRate < 1) return false;
  const rate = BigInt(sampleRate);
  const actual = deliveryTimestampNumerator(stream.end) * rate;
  const actualDenominator = deliveryTimestampDenominator(stream.end);
  if (actual % actualDenominator !== 0n) return false;
  const samples = actual / actualDenominator;
  const expected = deliveryTimestampNumerator(filmEnd) * rate;
  const expectedDenominator = deliveryTimestampDenominator(filmEnd);
  const floor = expected / expectedDenominator;
  return (
    samples === floor ||
    (expected % expectedDenominator !== 0n && samples === floor + 1n)
  );
}
