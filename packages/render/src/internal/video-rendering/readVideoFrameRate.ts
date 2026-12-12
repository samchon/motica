import type {
  IAutoMovieProductionFrameRate,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
} from "@automovie/interface";

import { MAXIMUM_AVRATIONAL_TERM } from "./MAXIMUM_AVRATIONAL_TERM";
import { MAXIMUM_VIDEO_RATE_TERM } from "./MAXIMUM_VIDEO_RATE_TERM";
import { boundedRate } from "./boundedRate";
import { refuseVideoEncoding } from "./refuseVideoEncoding";

/** Return FFmpeg's exact rational presentation rate for a numeric frame rate. */
export function readVideoFrameRate(
  fps: number,
  path: string = "$input.fps",
): IAutoMovieResult<IAutoMovieProductionFrameRate, IAutoMovieVideoEncodingError, null> {
  function unavailable(reason: string): IAutoMovieResult.IFailure<null, IAutoMovieVideoEncodingError> {
    return refuseVideoEncoding(
      "frame-rate", path, fps,
      "A positive rational rate supported by FFmpeg.", reason,
      "Choose a positive frame rate that FFmpeg can represent.",
    );
  }
  if (!(fps > 0))
    return unavailable("A video's frame rate has no positive FFmpeg representation");
  if (fps > Number(MAXIMUM_AVRATIONAL_TERM) + 3)
    return unavailable("A video's frame rate exceeds FFmpeg's range");
  const exponent: number = Math.max(0, Math.floor(Math.log2(fps)));
  const scale: number = 2 ** (61 - exponent);
  const numerator: bigint = BigInt(Math.floor(fps * scale + 0.5));
  const denominator: bigint = BigInt(scale);
  let rate: IAutoMovieProductionFrameRate = boundedRate(
    numerator,
    denominator,
    MAXIMUM_VIDEO_RATE_TERM,
  );
  if (rate.numerator === 0 || rate.denominator === 0)
    rate = boundedRate(numerator, denominator, MAXIMUM_AVRATIONAL_TERM);
  if (rate.numerator === 0 || rate.denominator === 0)
    return unavailable("A video's frame rate has no positive FFmpeg representation");
  return { success: true, value: rate };
}
