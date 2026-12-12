import type { IAutoMoviePlanAlphaWrapProps, IAutoMovieResult, IAutoMovieVideoEncodingError } from "@automovie/interface";

import { guidePassFramePattern } from "../capture-guides/guidePassFramePattern";
import { refuseVideoEncoding } from "./refuseVideoEncoding";

/** Plan a lossless, silent QuickTime wrapper for transparent PNG frames. */
export function planVideoAlphaWrap(props: IAutoMoviePlanAlphaWrapProps): IAutoMovieResult<string[], IAutoMovieVideoEncodingError, null> {
  if (props.frameCount <= 0 || !Number.isSafeInteger(props.frameCount))
    return refuseVideoEncoding(
      "clock", "$input.frameCount", props.frameCount,
      "A positive safe-integer frame count.",
      `An alpha wrap needs a positive whole number of frames, not ${props.frameCount}`,
      "Supply the actual number of captured frames.",
    );
  const pattern: string = guidePassFramePattern("beauty");
  const value: string[] = [
    "-y",
    "-v",
    "error",
    "-framerate",
    `${props.frameRate.numerator}/${props.frameRate.denominator}`,
    "-i",
    `${props.frameDir}/${pattern}`,
    "-frames:v",
    String(props.frameCount),
    "-map",
    "0:v:0",
    "-c:v",
    "copy",
    "-an",
    "-map_metadata",
    "-1",
    "-fflags",
    "+bitexact",
    "-flags:v",
    "+bitexact",
    props.outputPath,
  ];
  return { success: true, value };
}
