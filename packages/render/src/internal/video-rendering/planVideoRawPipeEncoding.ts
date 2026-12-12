import type {
  IAutoMoviePlanVideoEncodingProps,
  IAutoMovieRenderSpec,
  IAutoMovieResult,
  IAutoMovieVideoEncodingError,
  IAutoMovieVideoEncodingPlan,
} from "@automovie/interface";

import { planVideoEncoding } from "./planVideoEncoding";

/**
 * Plan the FFmpeg argument vector that encodes raw top-down RGBA frames
 * streamed directly on standard input (`pipe:0`) with the exact same clock,
 * color tagging, timescales, H.264 profile and optional AAC soundtrack as
 * {@link planVideoEncoding}.
 */
export function planVideoRawPipeEncoding(
  props: IAutoMoviePlanVideoEncodingProps,
): IAutoMovieResult<IAutoMovieVideoEncodingPlan, IAutoMovieVideoEncodingError, null> {
  const admitted = planVideoEncoding(props);
  if (!admitted.success) return admitted;
  const planned: IAutoMovieVideoEncodingPlan = admitted.value;
  const { width, height }: IAutoMovieRenderSpec["frameFormat"] =
    props.spec.frameFormat;
  const framerateIndex: number = planned.args.indexOf("-framerate");
  const inputIndex: number = planned.args.indexOf("-i");
  const rate: string = planned.args[framerateIndex + 1]!;
  const value: IAutoMovieVideoEncodingPlan = {
    frameCount: planned.frameCount,
    frameRate: planned.frameRate,
    args: [
      ...planned.args.slice(0, framerateIndex),
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-video_size",
      `${width}x${height}`,
      "-framerate",
      rate,
      "-i",
      "pipe:0",
      ...planned.args.slice(inputIndex + 2),
    ],
  };
  return { ...admitted, value };
}
